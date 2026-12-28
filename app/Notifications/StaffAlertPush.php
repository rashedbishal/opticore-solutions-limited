<?php

namespace App\Notifications;

use App\Models\Admin;
use App\Support\Security\PublicHost;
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

    /**
     * Checked again at the moment of sending: a name that was public when the
     * device signed up may point into our own network by now.
     */
    public function shouldSend(object $notifiable, string $channel): bool
    {
        if ($notifiable instanceof Admin) {
            $hosts = app(PublicHost::class);
            $notifiable->pushSubscriptions()->get()
                ->filter(fn ($s): bool => $hosts->check((string) parse_url($s->endpoint, PHP_URL_HOST)) === PublicHost::INTERNAL)
                ->each->delete();
            $notifiable->unsetRelation('pushSubscriptions');
        }

        return true;
    }

    public function toWebPush(object $notifiable, Notification $notification): WebPushMessage
    {
        // Its own tag, so it never replaces or closes a call notification.
        return (new WebPushMessage)->title('Opticore')->tag('staff-alert-'.md5($this->title.$this->url))->body($this->title)->data(['url' => $this->url]);
    }
}
