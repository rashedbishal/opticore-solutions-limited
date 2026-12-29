<?php

namespace App\Support\StorageCleanup;

use App\Support\Backup\RestoreBackup;
use Illuminate\Support\Facades\Storage;
use League\Flysystem\FilesystemException;

/**
 * Finds stored files nothing in the CMS uses any more, on the public disk
 * (website images) and the private disk (CVs, chat files, lead files…).
 *
 * Never listed: files changed in the last 24 hours (maybe mid-upload),
 * hidden files, and protected folders — invoices (named from invoice
 * numbers, not stored paths), the recycle bin, and the calling-app
 * download.
 */
class UnusedFiles
{
    public const array DISKS = ['public', 'local'];

    /** @var array<string, array<int, string>> */
    public const array PROTECTED = [
        'local' => ['invoices', StorageRecycleBin::FOLDER, 'calling-app', 'livewire-tmp', RestoreBackup::FOLDER, 'nightly-backups', 'db-backups'],
        'public' => [],
    ];

    /**
     * @return array<int, array{disk: string, path: string, folder: string, size: int, modified: int}>
     */
    public function find(): array
    {
        $candidates = [];

        foreach (self::DISKS as $disk) {
            foreach ($this->files($disk) as $file) {
                $candidates[] = $file;
            }
        }

        if ($candidates === []) {
            return [];
        }

        $folders = array_values(array_unique(array_map(fn (array $f): string => explode('/', $f['path'])[0], $candidates)));
        $index = ReferenceIndex::build($folders);

        return array_values(array_filter($candidates, fn (array $f): bool => ! $index->mentions($f['path'])));
    }

    /**
     * Which of these files may be removed right now. The database is searched once for all of them, so pass the
     * whole list rather than asking file by file.
     *
     * @param  array<int, array{disk: string, path: string}>  $files
     * @return array<int, array{disk: string, path: string}>
     */
    public function stillUnused(array $files): array
    {
        $files = array_values(array_filter(
            $files,
            fn (array $f): bool => $this->allowed($f['disk'], $f['path']) && Storage::disk($f['disk'])->exists($f['path']),
        ));

        $index = ReferenceIndex::build(array_values(array_unique(array_map(fn (array $f): string => explode('/', $f['path'])[0], $files))));

        return array_values(array_filter($files, fn (array $f): bool => ! $index->mentions($f['path'])));
    }

    /**
     * Space used per top-level folder, for the overview.
     *
     * @return array<int, array{disk: string, folder: string, files: int, size: int}>
     */
    public function usage(): array
    {
        $rows = [];

        foreach (self::DISKS as $disk) {
            $storage = Storage::disk($disk);

            foreach ($this->paths($disk) as $path) {
                if (str_starts_with(basename($path), '.')) {
                    continue;
                }

                $folder = str_contains($path, '/') ? explode('/', $path)[0] : '(top level)';
                $key = "{$disk}:{$folder}";
                $rows[$key] ??= ['disk' => $disk, 'folder' => $folder, 'files' => 0, 'size' => 0];
                $rows[$key]['files']++;
                $rows[$key]['size'] += (int) $storage->size($path);
            }
        }

        usort($rows, fn (array $a, array $b): int => $b['size'] <=> $a['size']);

        return $rows;
    }

    public function allowed(string $disk, string $path): bool
    {
        if (! in_array($disk, self::DISKS, true) || $path === '' || str_contains($path, '\\')) {
            return false;
        }

        // Only a plain path: `./invoices/x` or `a//b` would slip past the protected folders below.
        if (array_intersect(explode('/', $path), ['', '.', '..']) !== []) {
            return false;
        }

        if (str_starts_with(basename($path), '.') || ! str_contains($path, '/')) {
            return false;
        }

        $folder = explode('/', $path)[0];

        return ! in_array($folder, self::PROTECTED[$disk], true);
    }

    /** @var array<int, string> folders (as "disk:folder") this server could not open */
    private array $unreadable = [];

    /**
     * The folders that could not be read during this scan, so the page can say so.
     *
     * @return array<int, string>
     */
    public function unreadable(): array
    {
        return array_values(array_unique($this->unreadable));
    }

    /**
     * Every file on a disk. A folder the server may not open (a leftover with the wrong owner, say) is skipped and
     * remembered instead of failing the whole scan.
     *
     * @return array<int, string>
     */
    private function paths(string $disk): array
    {
        $storage = Storage::disk($disk);
        $paths = $storage->files();

        foreach ($storage->directories() as $directory) {
            try {
                array_push($paths, ...$storage->allFiles($directory));
            } catch (FilesystemException) {
                $this->unreadable[] = "{$disk}:{$directory}";
            }
        }

        return $paths;
    }

    /**
     * @return array<int, array{disk: string, path: string, folder: string, size: int, modified: int}>
     */
    private function files(string $disk): array
    {
        $storage = Storage::disk($disk);
        $cutoff = now()->subDay()->getTimestamp();
        $found = [];

        foreach ($this->paths($disk) as $path) {
            if (! $this->allowed($disk, $path)) {
                continue;
            }

            $modified = (int) $storage->lastModified($path);

            if ($modified > $cutoff) {
                continue;
            }

            $found[] = [
                'disk' => $disk,
                'path' => $path,
                'folder' => explode('/', $path)[0],
                'size' => (int) $storage->size($path),
                'modified' => $modified,
            ];
        }

        return $found;
    }
}
