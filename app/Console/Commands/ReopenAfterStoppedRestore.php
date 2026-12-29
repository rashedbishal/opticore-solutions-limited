<?php

namespace App\Console\Commands;

use App\Support\Backup\RestoreStatus;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

#[Signature('backup:rescue')]
#[Description('Reopen the site and record a failure when a restore was stopped halfway (its worker was killed).')]
class ReopenAfterStoppedRestore extends Command
{
    /**
     * A restore closes the site while it replaces the data. When its worker is killed (not stopped normally), nothing is left
     * to open the site again. Run every minute, also while the site is closed. It does nothing unless a restore is marked
     * "running" with no process holding the lock, so a deploy's own maintenance mode is never touched.
     */
    public function handle(): int
    {
        if (! RestoreStatus::stoppedMidway()) {
            return self::SUCCESS;
        }

        $wasClosed = app()->isDownForMaintenance();

        if ($wasClosed) {
            $this->callSilently('up');
        }

        RestoreStatus::failed('The restore stopped without finishing (its worker was stopped). '.($wasClosed ? 'The site was closed and has been reopened. ' : '').'Check that the data is what you expect, then try again.');
        Log::warning('A restore that stopped halfway was found.', ['site_reopened' => $wasClosed]);

        return self::SUCCESS;
    }
}
