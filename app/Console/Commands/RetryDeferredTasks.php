<?php

namespace App\Console\Commands;

use App\Jobs\RunDeferredTask;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

#[Signature('deferred:retry')]
#[Description('Queue again any deferred work that is still waiting after a long time.')]
class RetryDeferredTasks extends Command
{
    public function handle(): int
    {
        $ids = DB::table('deferred_tasks')->where('status', 'pending')->where('created_at', '<', now()->subMinutes(30))->pluck('id');
        $ids->each(fn (int $id) => RunDeferredTask::dispatch($id));
        $this->info("{$ids->count()} queued again.");

        return self::SUCCESS;
    }
}
