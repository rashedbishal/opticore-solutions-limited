<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Tells open chat windows to fetch the new message. Carries only the room id.
 */
class StaffChatMessageSent implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets;

    public function __construct(public int $roomId) {}

    public function broadcastOn(): PrivateChannel
    {
        return new PrivateChannel("staff.chat.{$this->roomId}");
    }
}
