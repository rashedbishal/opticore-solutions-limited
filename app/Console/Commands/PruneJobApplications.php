<?php

namespace App\Console\Commands;

use App\Models\JobApplication;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

#[Signature('careers:prune-applications {--months= : Keep this many months (default from config/careers.php)}')]
#[Description('Delete job applications, and their résumé files, that are older than the retention period.')]
class PruneJobApplications extends Command
{
    public function handle(): int
    {
        $months = (int) ($this->option('months') ?: config('careers.retention_months'));

        if ($months < 1) {
            $this->warn('Retention is switched off (months below 1): nothing deleted.');

            return self::SUCCESS;
        }

        $deleted = 0;

        JobApplication::query()->where('created_at', '<', now()->subMonths($months))->eachById(function (JobApplication $application) use (&$deleted): void {
            Storage::disk('local')->delete($application->resume_path);
            $application->delete();
            $deleted++;
        });

        $this->info("Deleted {$deleted} application(s) older than {$months} month(s).");

        return self::SUCCESS;
    }
}
