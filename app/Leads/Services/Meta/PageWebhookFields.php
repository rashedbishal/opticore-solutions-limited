<?php

namespace App\Leads\Services\Meta;

use App\Leads\Enums\LeadSourceType;
use App\Leads\Models\LeadSource;

/**
 * Which Page webhook fields each Facebook source needs. Since subscribing a
 * Page replaces its whole field list, every subscribe call also keeps the
 * fields the Page's other active sources rely on.
 */
class PageWebhookFields
{
    public const MESSENGER = 'messages,messaging_postbacks,standby';

    public const LEAD_ADS = 'leadgen';

    public static function for(LeadSourceType $type): ?string
    {
        return match ($type) {
            LeadSourceType::FacebookMessenger => self::MESSENGER,
            LeadSourceType::FacebookLeadAds => self::LEAD_ADS,
            default => null,
        };
    }

    /**
     * Fields needed by the other active Facebook sources on the same Page.
     *
     * @return array<int, string>
     */
    public static function neededByOthersOnPage(string $pageId, int|string|null $exceptSourceId = null): array
    {
        return LeadSource::query()
            ->whereIn('type', [LeadSourceType::FacebookMessenger, LeadSourceType::FacebookLeadAds])
            ->where('is_active', true)
            ->when($exceptSourceId !== null, fn ($query) => $query->whereKeyNot($exceptSourceId))
            ->get()
            ->filter(fn (LeadSource $source) => (string) ($source->config['page_id'] ?? '') === $pageId)
            ->flatMap(fn (LeadSource $source) => explode(',', (string) self::for($source->type)))
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    /**
     * The Meta App ID set in the CMS on this source, or else on another
     * active Facebook source for the same Page.
     */
    public static function appIdFor(LeadSource $source): ?string
    {
        $own = trim((string) ($source->config['app_id'] ?? ''));

        if ($own !== '') {
            return $own;
        }

        $pageId = (string) ($source->config['page_id'] ?? '');

        $other = LeadSource::query()
            ->whereIn('type', [LeadSourceType::FacebookMessenger, LeadSourceType::FacebookLeadAds])
            ->where('is_active', true)
            ->get()
            ->first(fn (LeadSource $candidate) => (string) ($candidate->config['page_id'] ?? '') === $pageId
                && trim((string) ($candidate->config['app_id'] ?? '')) !== '');

        return $other !== null ? trim((string) $other->config['app_id']) : null;
    }
}
