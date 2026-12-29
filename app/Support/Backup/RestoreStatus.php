<?php

namespace App\Support\Backup;

use Illuminate\Support\Carbon;

/**
 * How the latest restore is going: queued, running, done or failed, in a small JSON file beside the backups.
 *
 * Not in the database (a restore replaces it) and not in the cache (a restore flushes it). Written in one
 * step (a temporary file, then a rename), so a page reading it never meets half a file.
 */
final class RestoreStatus
{
    public const QUEUED = 'queued';

    public const RUNNING = 'running';

    public const DONE = 'done';

    public const FAILED = 'failed';

    public const IDLE = 'idle';

    /** A restore that waited this long without a worker taking it up is given up on. */
    private const QUEUED_FOR_MINUTES = 30;

    public static function path(): string
    {
        return RestoreBackup::folderPath().'/restore-status.json';
    }

    /**
     * @return array{state: string, message: string|null, backup: string|null, by: string|null, queued_at: string|null, started_at: string|null, finished_at: string|null}
     */
    public static function read(): array
    {
        $saved = is_file(self::path()) ? json_decode((string) @file_get_contents(self::path()), true) : null;
        $saved = is_array($saved) ? $saved : [];
        $status = [
            'state' => is_string($saved['state'] ?? null) ? $saved['state'] : self::IDLE,
            'message' => $saved['message'] ?? null,
            'backup' => $saved['backup'] ?? null,
            'by' => $saved['by'] ?? null,
            'queued_at' => $saved['queued_at'] ?? null,
            'started_at' => $saved['started_at'] ?? null,
            'finished_at' => $saved['finished_at'] ?? null,
        ];

        // "Running" is only true while the process doing it holds the lock; if nobody does, it was stopped.
        if ($status['state'] === self::RUNNING && ! BackupLock::busy()) {
            return ['state' => self::FAILED, 'message' => 'The restore stopped without finishing. Check that the site is open and the data is what you expect, then try again.'] + $status;
        }

        if ($status['state'] === self::QUEUED && ($status['queued_at'] === null || Carbon::parse($status['queued_at'])->lt(now()->subMinutes(self::QUEUED_FOR_MINUTES)))) {
            return ['state' => self::FAILED, 'message' => 'The restore never started: no queue worker took it up. Check that the queue is running, then try again.'] + $status;
        }

        return $status;
    }

    /**
     * A restore was marked "running", but nothing holds the lock any more: the process doing it died (it was killed, or the
     * machine restarted). The system drops a file lock by itself the moment its process ends, so a free lock means it is over.
     */
    public static function stoppedMidway(): bool
    {
        $saved = is_file(self::path()) ? json_decode((string) @file_get_contents(self::path()), true) : null;

        return is_array($saved) && ($saved['state'] ?? null) === self::RUNNING && ! BackupLock::busy();
    }

    public static function active(): bool
    {
        return in_array(self::read()['state'], [self::QUEUED, self::RUNNING], true);
    }

    public static function queued(string $backup, string $by): void
    {
        self::write(['state' => self::QUEUED, 'message' => null, 'backup' => $backup, 'by' => $by, 'queued_at' => now()->toIso8601String(), 'started_at' => null, 'finished_at' => null]);
    }

    public static function running(): void
    {
        self::write(['state' => self::RUNNING, 'started_at' => now()->toIso8601String()]);
    }

    public static function done(string $message): void
    {
        self::write(['state' => self::DONE, 'message' => $message, 'finished_at' => now()->toIso8601String()]);
    }

    public static function failed(string $message): void
    {
        self::write(['state' => self::FAILED, 'message' => $message, 'finished_at' => now()->toIso8601String()]);
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    private static function write(array $changes): void
    {
        $saved = is_file(self::path()) ? json_decode((string) @file_get_contents(self::path()), true) : null;
        $temporary = self::path().'.'.bin2hex(random_bytes(4)).'.tmp';

        file_put_contents($temporary, (string) json_encode(array_merge(is_array($saved) ? $saved : [], $changes), JSON_PRETTY_PRINT));
        // (the web server and the queue worker are different users of one group: both must read it)
        RestoreBackup::shareWithGroup($temporary);
        rename($temporary, self::path());
    }
}
