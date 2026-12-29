<?php

namespace App\Console\Commands;

use App\Support\Backup\BackupLock;
use App\Support\Backup\RestoreBackup;
use App\Support\Backup\RestoreStatus;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

#[Signature('backup:restore {file : Path of a backup zip made by this site}')]
#[Description('Put a backup back. A databases backup replaces everything in the databases.')]
class RestoreFromBackup extends Command
{
    public function handle(RestoreBackup $backup): int
    {
        $file = (string) $this->argument('file');

        // Said before the question, not after it.
        if (! is_file($file)) {
            $this->error("There is no file at {$file}.");

            return self::FAILURE;
        }

        if (! $this->confirm('This overwrites current data with the backup. Continue?')) {
            return self::FAILURE;
        }

        try {
            $lock = $this->takeTheLock();
        } catch (Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        if ($lock === null) {
            $this->error('A backup or restore is already running (or one is waiting to start from the Restore screen). Wait for it to finish, then try again.');

            return self::FAILURE;
        }

        // The same bookkeeping as a restore from the screen, so that screen shows this one while it runs and will not start another.
        RestoreStatus::queued(basename($file), 'the command line ('.$this->who().')');
        RestoreStatus::running();

        try {
            // No time limit here: this is the way to restore a backup too large for a web request.
            $message = $backup->forTheCommandLine()->restore($file);
        } catch (Throwable $e) {
            // (a refusal the person can act on is not an error to report; an unexpected one is)
            $e instanceof RuntimeException || report($e);
            $reason = $e instanceof RuntimeException ? $e->getMessage() : 'The restore stopped: '.Str::limit($e->getMessage(), 200);
            RestoreStatus::failed($reason);
            $this->error($reason);

            return self::FAILURE;
        } finally {
            $lock->release();
        }

        RestoreStatus::done($message);
        Log::warning('A backup was restored.', ['by' => 'command line ('.$this->who().')', 'file' => basename($file)]);
        $this->info($message);

        return self::SUCCESS;
    }

    /**
     * One backup or restore at a time, with the same lock the Restore screen and the backup download use. A restore waiting for
     * its queue worker counts too: it would start the moment this one ended and put back a different backup.
     */
    private function takeTheLock(): ?BackupLock
    {
        $start = BackupLock::acquire('start');

        try {
            return $start === null || RestoreStatus::active() ? null : BackupLock::acquire();
        } finally {
            $start?->release();
        }
    }

    private function who(): string
    {
        $user = function_exists('posix_geteuid') ? (posix_getpwuid(posix_geteuid())['name'] ?? null) : null;

        return Str::limit((string) ($user ?? 'unknown'), 40, '');
    }
}
