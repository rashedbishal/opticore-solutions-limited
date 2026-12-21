<?php

namespace App\Jobs;

use App\Support\StaffApp\StaffAppDevice;
use App\Support\StaffApp\StaffAppFirebase;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Kreait\Firebase\Messaging\AndroidConfig;
use Kreait\Firebase\Messaging\ApnsConfig;
use Kreait\Firebase\Messaging\CloudMessage;
use Kreait\Firebase\Messaging\Notification;

/**
 * Sends one alert to every staff-app phone of the given people through
 * Firebase. Phones Firebase no longer knows are removed.
 */
class SendStaffAppPush implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    /**
     * @param  array<int, int>  $adminIds
     */
    public function __construct(
        public array $adminIds,
        public string $title,
        public string $body,
        public string $url,
        public bool $urgent = false,
        public ?string $tag = null,
    ) {
        $this->onQueue($urgent ? 'high' : 'default');
    }

    public function handle(StaffAppFirebase $firebase): void
    {
        if (! $firebase->isConfigured()) {
            return;
        }

        $tokens = StaffAppDevice::query()->whereIn('admin_id', $this->adminIds)->pluck('token')->all();

        if ($tokens === []) {
            return;
        }

        $android = ['priority' => $this->urgent ? 'high' : 'normal', 'notification' => ['channel_id' => 'staff_alerts']];
        $apns = ['headers' => ['apns-priority' => $this->urgent ? '10' : '5']];

        if ($this->tag !== null) {
            $android['notification']['tag'] = $this->tag;
            $apns['headers']['apns-collapse-id'] = substr($this->tag, 0, 64);
        }

        $message = CloudMessage::new()
            ->withNotification(Notification::create($this->title, $this->body))
            ->withData(['url' => $this->url])
            ->withAndroidConfig(AndroidConfig::fromArray($android))
            ->withApnsConfig(ApnsConfig::fromArray($apns));

        $report = $firebase->messaging()->sendMulticast($message, $tokens);

        $gone = array_merge($report->unknownTokens(), $report->invalidTokens());

        if ($gone !== []) {
            StaffAppDevice::query()->whereIn('token', $gone)->delete();
        }
    }
}
