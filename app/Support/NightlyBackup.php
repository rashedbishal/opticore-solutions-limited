<?php

namespace App\Support;

use App\Support\Backup\BackupSeal;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use RuntimeException;
use ZipArchive;

/**
 * The nightly backup (ARC-11): one zip of the three databases and one of the
 * uploaded files, with an optional copy to another place.
 */
class NightlyBackup
{
    public const FOLDER = 'nightly-backups';

    /** Folders that are not worth saving, or would put backups inside backups. */
    private const SKIP = ['nightly-backups', 'db-backups', 'livewire-tmp'];

    public function __construct(private readonly DatabaseBackupService $databases) {}

    /**
     * @return array<int, string> names of the files written
     */
    public function run(): array
    {
        $folder = storage_path('app/private/'.self::FOLDER);
        File::ensureDirectoryExists($folder, 0700);
        $stamp = now()->format('Y-m-d_His');

        $database = "{$folder}/{$stamp}-databases.zip";

        if (! File::move($this->databases->createZipArchive(), $database)) {
            throw new RuntimeException('The database backup could not be moved into place.');
        }

        $files = "{$folder}/{$stamp}-files.zip";
        $this->zipUploads($files);

        $written = array_values(array_filter([$database, $files], 'is_file'));

        foreach ($written as $path) {
            chmod($path, 0600);
            $this->copyAway($path);
        }

        $this->prune($folder);

        return array_map('basename', $written);
    }

    private function zipUploads(string $target): void
    {
        $zip = new ZipArchive;

        if ($zip->open($target, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('The file backup could not be created.');
        }

        foreach (['private' => storage_path('app/private'), 'public' => storage_path('app/public')] as $name => $root) {
            if (! is_dir($root)) {
                continue;
            }

            foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, RecursiveDirectoryIterator::SKIP_DOTS)) as $file) {
                $relative = ltrim(substr($file->getPathname(), strlen($root)), DIRECTORY_SEPARATOR);

                if ($file->isFile() && ! $file->isLink() && ! in_array(explode(DIRECTORY_SEPARATOR, $relative)[0], self::SKIP, true)) {
                    $zip->addFile($file->getPathname(), "{$name}/{$relative}");
                }
            }
        }

        if (! $zip->close()) {
            throw new RuntimeException('The file backup could not be saved. Check free disk space.');
        }

        // With nothing uploaded there is no zip to sign.
        if (is_file($target)) {
            app(BackupSeal::class)->seal($target);
        }
    }

    private function copyAway(string $path): void
    {
        $disk = config('backup.copy_disk');

        if (blank($disk)) {
            return;
        }

        $stream = fopen($path, 'r');

        if (Storage::disk($disk)->put(self::FOLDER.'/'.basename($path), $stream) === false) {
            throw new RuntimeException("The copy to the [{$disk}] disk failed.");
        }

        is_resource($stream) && fclose($stream);
    }

    private function prune(string $folder): void
    {
        foreach (['databases', 'files'] as $kind) {
            collect(File::glob("{$folder}/*-{$kind}.zip"))->sortDesc()->slice(max(1, (int) config('backup.keep')))->each(fn (string $old) => File::delete($old));
        }
    }
}
