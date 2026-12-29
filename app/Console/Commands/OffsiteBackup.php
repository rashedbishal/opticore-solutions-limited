<?php

namespace App\Console\Commands;

use App\Support\Backup\BackupLock;
use App\Support\Backup\OffsiteBackupStatus;
use App\Support\DatabaseBackupService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use RuntimeException;
use Symfony\Component\Process\Process;
use Throwable;

/**
 * A signed backup of both databases, copied off this server every night (to Google Drive through rclone, whose
 * "crypt" remote scrambles the file before it leaves, so the storage provider only ever holds unreadable data).
 */
class OffsiteBackup extends Command
{
    protected $signature = 'backup:offsite';

    protected $description = 'Copy a sealed backup of the databases to the off-site place set in OFFSITE_BACKUP_REMOTE, and remove old copies there';

    public function handle(DatabaseBackupService $databases): int
    {
        $remote = rtrim((string) config('security.offsite.remote'), '/');

        if ($remote === '') {
            $this->components->info('No off-site place is set up (OFFSITE_BACKUP_REMOTE is empty), so nothing was done.');

            return self::SUCCESS;
        }

        $zip = null;
        $lock = null;

        try {
            // Not while a restore (or a download) is running, and not during one: both hold this lock.
            $lock = BackupLock::wait(900);

            if ($lock === null) {
                throw new RuntimeException('A restore or download kept the backups busy for 15 minutes, so tonight\'s copy was skipped.');
            }

            $zip = $databases->withoutTimeLimit()->createZipArchive();
            $name = 'opticore-'.now()->format('Y-m-d_His').'.zip';

            $this->rclone(['copyto', $zip, "{$remote}/{$name}"]);
            $size = (int) filesize($zip);

            // Only after the new copy is safely there: forget the ones older than the keep time.
            $this->rclone(['delete', $remote, '--include', 'opticore-*.zip', '--min-age', max(2, (int) config('security.offsite.keep_days')).'d']);

            OffsiteBackupStatus::succeeded($name, $size);
            $this->components->info("Copied {$name} off the server.");

            return self::SUCCESS;
        } catch (Throwable $e) {
            OffsiteBackupStatus::failed($e->getMessage());
            report($e);
            $this->components->error($e->getMessage());

            return self::FAILURE;
        } finally {
            if ($zip !== null) {
                File::delete($zip);
            }

            $lock?->release();
        }
    }

    /**
     * @param  array<int, string>  $arguments
     */
    private function rclone(array $arguments): void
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
