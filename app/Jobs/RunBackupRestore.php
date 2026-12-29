<?php

namespace App\Jobs;

use App\Support\Backup\BackupLock;
use App\Support\Backup\RestoreBackup;
use App\Support\Backup\RestoreStatus;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\MaxAttemptsExceededException;
use Illuminate\Queue\TimeoutExceededException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

/**
 * Puts a backup back, away from the web request (the site sits behind Cloudflare, which stops any request after about
 * 100 seconds, and a restore may take minutes).
 *
 * It runs once and only once: a second run would drop the same schema again. So it has its own queue connection whose
 * `retry_after` is longer than any run, and its own Horizon supervisor whose timeout is longer than the job's (see
 * config/queue.php and config/horizon.php); a failure ends it, never a retry. It holds the backup lock for its whole run.
 */
class RunBackupRestore implements ShouldQueue
{
    use Queueable;

    public const CONNECTION = 'restore';

    public const QUEUE = 'restore';

    /** How long it waits for a backup download that is still running when it is its turn. */
    private const WAIT_FOR_LOCK_SECONDS = 360;

    public int $tries = 1;

    public int $timeout = 1800;

    public bool $failOnTimeout = true;

    /** Whether the site was already closed before the restore began (a deploy, say): then it is not ours to open. */
    public bool $wasDown = true;

    private bool $recorded = false;

    /**
     * @param  string  $path  the backup zip, inside the backups folder
     * @param  bool  $temporary  an upload copied there only for this run: removed afterwards
     */
    public function __construct(public string $path, public string $backup, public string $by, public bool $temporary = false)
    {
        $this->onConnection(self::CONNECTION)->onQueue(self::QUEUE);
    }

    public function handle(RestoreBackup $restore): void
    {
        $lock = BackupLock::wait(self::WAIT_FOR_LOCK_SECONDS);

        if ($lock === null) {
            $this->giveUp(new RuntimeException('Another backup was still being made after six minutes, so the restore did not start. Try again.'));
            $this->removeUpload();

            return;
        }

        try {
            $this->wasDown = app()->isDownForMaintenance();
            RestoreStatus::running();

            $message = $restore->restore($this->safePath());

            RestoreStatus::done($message);
            Log::warning('A backup was restored.', ['by' => $this->by, 'file' => $this->backup]);
        } catch (Throwable $e) {
            $this->giveUp($e);
        } finally {
            $this->removeUpload();
            $lock->release();
        }
    }

    /** The worker calls this when it had to stop the job (it ran too long) or the job failed. */
    public function failed(Throwable $e): void
    {
        $this->record($e);
        $this->removeUpload();
    }

    private function giveUp(Throwable $e): void
    {
        $this->record($e);
        // Marks the job failed (once, never tried again) without raising the error a second time.
        $this->fail($e);
    }

    private function record(Throwable $e): void
    {
        if ($this->recorded) {
            return;
        }

        $this->recorded = true;

        // Never leave the site closed after a restore that did not finish (and, while it is closed, no queue worker picks up anything).
        if (! $this->wasDown && app()->isDownForMaintenance()) {
            rescue(fn () => Artisan::call('up'));
        }

        // (a refusal the person can act on is not an error to report; a stopped or unexpected one is)
        if (! $e instanceof RuntimeException || $e instanceof MaxAttemptsExceededException) {
            report($e);
        }

        RestoreStatus::failed($this->plain($e));
    }

    private function plain(Throwable $e): string
    {
        return match (true) {
            // (first: the timeout is a kind of RuntimeException too)
            $e instanceof TimeoutExceededException => 'The restore ran longer than 30 minutes and was stopped. Check the site and the data, then restore on the server with "php artisan backup:restore".',
            $e instanceof RuntimeException => $e->getMessage(),
            default => 'The restore stopped: '.Str::limit($e->getMessage(), 200),
        };
    }

    /**
     * The zip must be a zip inside the backups folder, whatever the queue handed over.
     */
    private function safePath(): string
    {
        $folder = realpath(RestoreBackup::folderPath());
        $real = realpath($this->path);

        if ($folder === false || $real === false || ! str_starts_with($real, $folder.DIRECTORY_SEPARATOR) || ! str_ends_with($real, '.zip')) {
            throw new RuntimeException('That backup is no longer here.');
        }

        return $real;
    }

    private function removeUpload(): void
    {
        // Only inside the backups folder, whatever the queue handed over (a changed job payload must not delete other files).
        if ($this->temporary) {
            try {
                File::delete($this->safePath());
            } catch (RuntimeException) {
                // not a zip in the backups folder: leave it alone
            }
        }
    }
}
