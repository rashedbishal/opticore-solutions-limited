<?php

namespace App\Support\Ai;

use App\Support\AgencySettings;

/**
 * Whether the assistant answers clients. Kept off the general settings screen
 * on purpose: only a Super Admin may change it, on the assistant's own page.
 */
class AiSwitch
{
    private const KEY = 'ai.client_chat_enabled';

    public static function on(): bool
    {
        return (int) (AgencySettings::all()[self::KEY] ?? config('ai.client_chat_enabled')) === 1;
    }

    public static function set(bool $on): void
    {
        AgencySettings::set(self::KEY, $on ? 1 : 0);
    }
}
