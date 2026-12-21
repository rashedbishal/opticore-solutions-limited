<?php

namespace App\Leads\Jobs;

use App\Leads\Enums\CallDirection;
use App\Leads\Enums\CallStatus;
use App\Leads\Models\LeadCall;
use App\Support\StaffApp\StaffAppPush;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;

/**
 * Tells the staff app on the ringing people's phones about an incoming
 * WhatsApp call, and later that the ringing is over. (The staff app only
 * alerts and opens the lead; answering happens in the calling app / browser.)
 * Only phones that got a "ringing" alert get the "ended" one, and it replaces
 * the ringing one.
 */
class SendStaffAppCallPush implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public function __construct(public string $callId, public bool $ended)
    {
        $this->onQueue('high');
    }

    public function handle(): void
    {
        $call = LeadCall::query()->with('lead')->find($this->callId);

        if ($call === null || $call->direction !== CallDirection::Inbound || $call->lead === null) {
            return;
        }

        $marker = "staff-app-call-pushed:{$call->id}";
        $adminIds = array_map('intval', $call->routed_user_ids ?? []);
        $url = '/admin/leads/'.$call->lead_id;
        $tag = 'wa-call-'.$call->id;

        if ($this->ended) {
            if (! Cache::pull($marker)) {
                return;
            }

            StaffAppPush::toAdmins($adminIds, 'Call ended', (string) $call->lead->name, $url, urgent: true, tag: $tag);

            return;
        }

        if ($call->status !== CallStatus::Ringing) {
            return;
        }

        StaffAppPush::toAdmins($adminIds, 'Incoming WhatsApp call', (string) $call->lead->name, $url, urgent: true, tag: $tag);
        Cache::put($marker, true, now()->addMinutes(10));
    }
}
