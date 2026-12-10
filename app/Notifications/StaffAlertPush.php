<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;
use NotificationChannels\WebPush\WebPushChannel;
use NotificationChannels\WebPush\WebPushMessage;

/**
 * A staff alert on their device (NOT-04: staff only). Only the subject is
 * sent: the details stay behind sign-in.
 */
class StaffAlertPush extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(private readonly string $title, private readonly string $url) {}

    /**
     * @return array<int, class-string>
     */
    public function via(object $notifiable): array
    {
        return [WebPushChannel::class];
    }

    public function toWebPush(object $notifiable, Notification $notification): WebPushMessage
    {
        // Its own tag, so it never replaces or closes a call notification.
        return (new WebPushMessage)->title('Opticore')->tag('staff-alert-'.md5($this->title.$this->url))->body($this->title)->data(['url' => $this->url]);
    }
}
