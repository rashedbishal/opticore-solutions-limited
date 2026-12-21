<?php

namespace App\Support\StaffApp;

use App\Jobs\SendStaffAppPush;

/**
 * The one entry point for alerting people on their staff-app phone. It does
 * nothing (and costs one cheap query) unless the Firebase key is set and the
 * person has a phone registered, so callers can use it without checking.
 */
class StaffAppPush
{
    /**
     * @param  array<int, int>  $adminIds
     * @param  string|null  $tag  A later push with the same tag replaces the earlier one on the phone.
     */
    public static function toAdmins(array $adminIds, string $title, string $body, string $url, bool $urgent = false, ?string $tag = null): void
    {
        $adminIds = array_values(array_unique(array_map('intval', $adminIds)));

        if ($adminIds === [] || ! app(StaffAppFirebase::class)->isConfigured()) {
            return;
        }

        if (! StaffAppDevice::query()->whereIn('admin_id', $adminIds)->exists()) {
            return;
        }

        SendStaffAppPush::dispatch($adminIds, $title, $body, $url, $urgent, $tag);
    }
}
