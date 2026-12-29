<?php

namespace App\Support\StorageCleanup;

use App\Models\StorageRecycleItem;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

/**
 * Removed files wait here (on the private disk) for 7 days so they can be
 * restored; after that the nightly clean-up deletes them for good.
 */
class StorageRecycleBin
{
    public const string FOLDER = 'storage-recycle';

    public const int KEEP_DAYS = 7;

    /**
     * Copies the file into the bin, records it, and only then removes the original: whatever fails on the way, the
     * original is still there and no file is left in the bin without a record.
     */
    public function move(string $disk, string $path, ?string $by): StorageRecycleItem
    {
        $source = Storage::disk($disk);
        $bin = Storage::disk('local');
        $binPath = self::FOLDER.'/'.Str::lower((string) Str::ulid()).'/'.basename($path);
        $size = (int) $source->size($path);
        $stream = $source->readStream($path);
        $copied = $stream !== null && $bin->writeStream($binPath, $stream);

        if (is_resource($stream)) {
            fclose($stream);
        }

        if (! $copied) {
            $bin->deleteDirectory(dirname($binPath));

            throw new RuntimeException("Could not move {$path} to the recycle bin.");
        }

        try {
            $item = StorageRecycleItem::create([
                'disk' => $disk,
                'original_path' => $path,
                'bin_path' => $binPath,
                'size' => $size,
                'deleted_by_name' => $by,
                'expires_at' => now()->addDays(self::KEEP_DAYS),
            ]);
        } catch (Throwable $e) {
            report($e);
            $bin->deleteDirectory(dirname($binPath));

            throw new RuntimeException("Could not record {$path} in the recycle bin, so it was left where it is.", previous: $e);
        }

        if (! $source->delete($path)) {
            // Cannot remove the original: undo, so the file is not both in use and in the bin.
            $item->delete();
            $bin->deleteDirectory(dirname($binPath));

            throw new RuntimeException("Could not remove {$path} after copying it, so it was left where it is.");
        }

        return $item;
    }

    public function restore(StorageRecycleItem $item): void
    {
        $target = Storage::disk($item->disk);

        if ($target->exists($item->original_path)) {
            throw new RuntimeException('A file with the same name is already back in that place.');
        }

        $stream = Storage::disk('local')->readStream($item->bin_path);

        if ($stream === null || ! $target->writeStream($item->original_path, $stream)) {
            throw new RuntimeException('Could not restore this file.');
        }

        if (is_resource($stream)) {
            fclose($stream);
        }

        $this->forget($item);
    }

    public function forget(StorageRecycleItem $item): void
    {
        Storage::disk('local')->deleteDirectory(dirname($item->bin_path));
        $item->delete();
    }

    /** Deletes bin items older than 7 days; returns how many. */
    public function purgeExpired(): int
    {
        $count = 0;

        StorageRecycleItem::query()->where('expires_at', '<=', now())->eachById(function (StorageRecycleItem $item) use (&$count): void {
            $this->forget($item);
            $count++;
        });

        return $count;
    }
}
