<?php

namespace App\Support;

/**
 * Switches only the mother admin can flip (SA-13). They stay on until turned
 * off (SA-17). Stored with the other agency settings as 0 or 1.
 */
class EmergencyControls
{
    public const CLIENT_PORTAL_OFF = 'emergency.client_portal_off';

    public const CLIENT_CHAT_OFF = 'emergency.client_chat_off';

    public const REGISTRATION_PAUSED = 'emergency.registration_paused';

    public const ORDERS_PAUSED = 'emergency.orders_paused';

    public static function on(string $key): bool
    {
        return (AgencySettings::all()[$key] ?? '0') === '1';
    }

    public static function set(string $key, bool $on, ?string $reason = null): void
    {
        AgencySettings::set($key, $on ? 1 : 0, $reason);
    }
}
