<?php

namespace App\Support\Backup;

use RuntimeException;
use Symfony\Component\Process\Process;

/**
 * The place backups are kept off this server (an rclone "remote:folder", e.g. Google Drive; OFFSITE_BACKUP_REMOTE).
 * Used by the nightly backup and for the safety copy a restore takes first, so neither leaves a copy on the server.
 */
final class OffsiteStore
{
    public static function configured(): bool
    {
        return trim((string) config('security.offsite.remote')) !== '';
    }

    /**
     * @throws RuntimeException when it could not be copied
     */
    public static function put(string $localFile, string $name): void
    {
        self::rclone(['copyto', $localFile, self::remote().'/'.$name]);
    }

    /**
     * Forget the nightly backups and safety copies older than the keep time. Call it only after a new copy is safely there.
     */
    public static function prune(): void
    {
        self::rclone(['delete', self::remote(), '--include', 'opticore-*.zip', '--include', 'before-restore-*.zip', '--min-age', max(2, (int) config('security.offsite.keep_days')).'d']);
    }

    private static function remote(): string
    {
        return rtrim((string) config('security.offsite.remote'), '/');
    }

    /**
     * @param  array<int, string>  $arguments
     */
    private static function rclone(array $arguments): void
    {
        $binary = (string) config('security.offsite.binary');

        if (! is_executable($binary)) {
            throw new RuntimeException("rclone is not installed at {$binary}.");
        }

        $process = new Process([$binary, ...$arguments]);
        $process->setTimeout(3600);
        $process->run();

        if (! $process->isSuccessful()) {
            // rclone's own words, without anything that looks like a key or token
            $said = preg_replace('/(token|secret|password|key)\S*/i', '$1…', trim($process->getErrorOutput().' '.$process->getOutput()));

            throw new RuntimeException('Copying to the off-site place failed: '.mb_substr((string) $said, -300));
        }
    }
}
