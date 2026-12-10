<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Passes call set-up messages from one browser to the other. Sent at once:
 * a queued delay would break the connection.
 */
class StaffCallSignal implements ShouldBroadcastNow
{
    use Dispatchable;

    /**
     * @param  array<string, mixed>  $signal
     */
    public function __construct(public int $adminId, public array $signal) {}

    public function broadcastOn(): PrivateChannel
    {
        return new PrivateChannel("staff.calls.{$this->adminId}");
    }
}
