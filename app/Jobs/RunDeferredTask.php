<?php

namespace App\Jobs;

use App\Support\Deferred\DeferredWork;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class RunDeferredTask implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    public function __construct(public int $taskId) {}

    /**
     * @return array<int, int>
     */
    public function backoff(): array
    {
        return [60, 300, 900, 3600];
    }

    public function handle(): void
    {
        try {
            DeferredWork::run($this->taskId);
        } catch (Throwable $e) {
            DeferredWork::failed($this->taskId, $e);

            throw $e;
        }
    }

    public function failed(Throwable $e): void
    {
        DeferredWork::giveUp($this->taskId, $e);
    }
}
