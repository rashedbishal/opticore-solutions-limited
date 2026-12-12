<?php

namespace App\Console\Commands;

use App\Models\Admin;
use App\Support\Backup\RehearseRestore;
use App\Support\Orders\OrderNotifications;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Throwable;

#[Signature('backup:rehearse')]
#[Description('Restore the latest backup into throw-away databases to prove it works, then drop them. Live data is not touched.')]
class RehearseBackupRestore extends Command
{
    public function handle(RehearseRestore $rehearse, OrderNotifications $notifications): int
    {
        try {
            foreach ($rehearse->run() as $label => $result) {
                $this->info("{$label}: {$result}");
            }
        } catch (Throwable $e) {
            $this->error($e->getMessage());

            Admin::query()->where('is_super_admin', true)->whereNull('disabled_at')->get()
                ->each(fn (Admin $a) => rescue(fn () => $notifications->toStaff($a, 'The backup rehearsal failed', 'A backup could not be restored', [$e->getMessage()], 'Open backups', url('/admin/configuration/restore'))));

            return self::FAILURE;
        }

        return self::SUCCESS;
    }
}
