<?php

namespace App\Console\Commands;

use App\Support\Backup\RestoreBackup;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('backup:restore {file : Path of a backup zip made by this site}')]
#[Description('Put a backup back. A databases backup replaces everything in the databases.')]
class RestoreFromBackup extends Command
{
    public function handle(RestoreBackup $backup): int
    {
        if (! $this->confirm('This overwrites current data with the backup. Continue?')) {
            return self::FAILURE;
        }

        $this->info($backup->restore((string) $this->argument('file')));

        return self::SUCCESS;
    }
}
