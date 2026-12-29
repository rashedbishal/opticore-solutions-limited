<?php

namespace App\Support\Backup;

use RuntimeException;

/**
 * "Only one backup or restore at a time", as a lock on a file in the backups folder.
 *
 * A file lock (not the cache, not the database) because a restore replaces the databases and ends by flushing
 * the cache: either would wipe a lock held there while the restore is still running. The system drops a file
 * lock by itself the moment the process holding it ends, however it ends, so a crashed restore cannot leave
 * one behind.
 *
 * Two names are used: 'run' is held for the whole of a restore or a download; 'start' is held for a moment by
 * the screen while it checks that nothing is going on and queues a restore, so two clicks at the same instant
 * cannot both queue one.
 */
final class BackupLock
{
    /** @param resource $handle */
    private function __construct(private $handle) {}

    /**
     * @return self|null null when someone else holds it
     *
     * @throws RuntimeException when the backups folder cannot be written to at all
     */
    public static function acquire(string $name = 'run'): ?self
    {
        $file = RestoreBackup::folderPath()."/.{$name}.lock";
        $created = ! file_exists($file);

        // The web server and the queue worker are different users of one group, and either may meet the file first: it is
        // made group-writable, and a file the other user made read-only for us is still lockable (a lock needs no write access).
        $handle = @fopen($file, 'c') ?: (is_file($file) ? @fopen($file, 'r') : false);

        if ($created && $handle !== false) {
            RestoreBackup::shareWithGroup($file);
        }

        if ($handle === false) {
            throw new RuntimeException('The backups folder cannot be written to, so nothing can be backed up or restored. Check its permissions.');
        }

        if (! flock($handle, LOCK_EX | LOCK_NB)) {
            fclose($handle);

            return null;
        }

        return new self($handle);
    }

    /**
     * Wait for it, up to a number of seconds (a download in progress frees it within minutes).
     */
    public static function wait(int $seconds, string $name = 'run'): ?self
    {
        $until = time() + $seconds;

        do {
            $lock = self::acquire($name);

            if ($lock !== null) {
                return $lock;
            }

            sleep(2);
        } while (time() < $until);

        return null;
    }

    public static function busy(string $name = 'run'): bool
    {
        $lock = self::acquire($name);
        $lock?->release();

        return $lock === null;
    }

    public function release(): void
    {
        if (is_resource($this->handle)) {
            flock($this->handle, LOCK_UN);
            fclose($this->handle);
        }
    }

    public function __destruct()
    {
        $this->release();
    }
}
