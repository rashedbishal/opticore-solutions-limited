<?php

namespace App\Console\Commands;

use App\Models\Admin;
use App\Support\NightlyBackup;
use App\Support\Orders\OrderNotifications;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Throwable;

#[Signature('backup:nightly')]
#[Description('Back up the databases and uploaded files, and tell the mother admin if it fails.')]
class RunNightlyBackup extends Command
{
    public function handle(NightlyBackup $backup, OrderNotifications $notifications): int
    {
        try {
            $this->info('Saved: '.implode(', ', $backup->run()));

            return self::SUCCESS;
        } catch (Throwable $e) {
            report($e);

            // A backup that fails quietly is worse than none.
            $mother = Admin::query()->where('is_super_admin', true)->first();

            if ($mother !== null) {
                $notifications->toStaff($mother, 'The nightly backup failed', 'Backup failed', ['Last night\'s backup did not finish. Check the application log.'], 'Open the admin panel', url('/admin'));
            }

            $this->error($e->getMessage());

            return self::FAILURE;
        }
    }
}
