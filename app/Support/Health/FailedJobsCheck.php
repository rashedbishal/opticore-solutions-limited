<?php

namespace App\Support\Health;

use Illuminate\Support\Facades\DB;
use Spatie\Health\Checks\Check;
use Spatie\Health\Checks\Result;

/**
 * Background tasks (emails, PDFs, imports…) that gave up. A few now and then are normal; a pile means something is
 * broken and no one is being told.
 */
class FailedJobsCheck extends Check
{
    protected int $warnAbove = 5;

    protected int $failAbove = 25;

    public function warnWhenMoreThan(int $count): self
    {
        $this->warnAbove = $count;

        return $this;
    }

    public function failWhenMoreThan(int $count): self
    {
        $this->failAbove = $count;

        return $this;
    }

    public function run(): Result
    {
        $count = DB::connection(config('queue.failed.database'))->table((string) config('queue.failed.table', 'failed_jobs'))->count();
        $result = Result::make()->meta(['failed_jobs' => $count])->shortSummary((string) $count);

        return match (true) {
            $count > $this->failAbove => $result->failed("{$count} background tasks have failed (more than {$this->failAbove})."),
            $count > $this->warnAbove => $result->warning("{$count} background tasks have failed (more than {$this->warnAbove})."),
            default => $result->ok(),
        };
    }
}
