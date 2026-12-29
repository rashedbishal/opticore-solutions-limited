<?php

namespace App\Support\Health;

use App\Support\Backup\OffsiteBackupStatus;
use Carbon\CarbonImmutable;
use Spatie\Health\Checks\Check;
use Spatie\Health\Checks\Result;

/**
 * The nightly off-site backup: it must have worked last night. (Only registered once an off-site place is set up.)
 */
class OffsiteBackupCheck extends Check
{
    public function run(): Result
    {
        $status = OffsiteBackupStatus::read();
        $result = Result::make();

        if ($status['last_success_at'] === null) {
            return $result->failed($status['last_error'] ? 'The off-site backup has never worked: '.$status['last_error'] : 'The off-site backup has not run yet.');
        }

        $last = CarbonImmutable::parse($status['last_success_at']);

        // Nightly: a day and a half without a good one means at least one night was missed.
        if ($last->lt(now()->subHours(36))) {
            return $result->failed('The last good off-site backup was '.$last->diffForHumans().'.'.($status['last_error'] ? ' The last attempt failed: '.$status['last_error'] : ''));
        }

        return $result->ok()->shortSummary($last->diffForHumans());
    }
}
