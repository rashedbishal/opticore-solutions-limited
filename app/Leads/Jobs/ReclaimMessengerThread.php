<?php

namespace App\Leads\Jobs;

use App\Leads\Models\LeadSource;
use App\Leads\Services\Meta\MetaGraph;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

/**
 * A customer's message arrived as a Messenger `standby` event, meaning
 * another app (Business Suite Inbox, Meta Business AI, …) controls their
 * thread. Takes control back so the next messages arrive normally and
 * agents can reply. Only works while this app is the Page's primary
 * receiver in Conversation routing.
 */
class ReclaimMessengerThread implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    /** At most one attempt per thread in this window, so two apps never fight over it. */
    public const COOLDOWN_SECONDS = 300;

    public function __construct(
        public LeadSource $source,
        public string $psid,
    ) {}

    /**
     * Queues a reclaim unless one ran for this thread recently.
     */
    public static function dispatchThrottled(LeadSource $source, string $psid): void
    {
        if (Cache::add("leads:messenger-reclaim:{$source->id}:{$psid}", true, self::COOLDOWN_SECONDS)) {
            self::dispatch($source, $psid);
        }
    }

    public function handle(MetaGraph $graph): void
    {
        $token = (string) ($this->source->config['page_access_token'] ?? '');

        if ($token === '') {
            return;
        }

        $context = ['lead_source_id' => $this->source->id, 'psid' => $this->psid];
        $before = $graph->threadOwner($this->psid, $token);
        $taken = $graph->takeThreadControl($this->psid, $token);

        Log::log($taken['success'] ? 'info' : 'warning', 'Messenger standby message: take_thread_control '.($taken['success'] ? 'succeeded' : 'failed').'.', [
            ...$context,
            'thread_owner_before' => $before,
            'thread_owner_after' => $graph->threadOwner($this->psid, $token),
            'error' => $taken['error'],
        ]);
    }
}
