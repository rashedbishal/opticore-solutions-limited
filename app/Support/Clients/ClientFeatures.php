<?php

namespace App\Support\Clients;

use App\Models\Company;

/**
 * The portal features that can be switched off for one company, and the pages
 * each covers.
 */
class ClientFeatures
{
    /** @var array<string, array{label: string, paths: array<int, string>}> */
    public const FEATURES = [
        'ordering' => ['label' => 'New orders', 'paths' => ['order-drafts', 'order-drafts/*']],
        'meetings' => ['label' => 'Meetings', 'paths' => ['meetings', 'meetings/*']],
        'messaging' => ['label' => 'Messaging', 'paths' => ['user-chat/*', 'projects/*/messages']],
    ];

    public static function off(?string $companyId, string $feature): bool
    {
        if ($companyId === null) {
            return false;
        }

        return in_array($feature, self::disabled($companyId), true);
    }

    /**
     * @return array<int, string>
     */
    public static function disabled(string $companyId): array
    {
        $value = Company::query()->whereKey($companyId)->value('disabled_features');

        return is_string($value) ? (array) json_decode($value, true) : (array) $value;
    }
}
