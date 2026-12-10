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

    private const TRANSLATE = 'ai.translation_enabled';

    private const EXPLAIN = 'ai.risk_explanations';

    /** Plain-language explanations of a project's risk warnings (AI-13). Off until a Super Admin turns it on. */
    public static function explanationsOn(): bool
    {
        return self::on() && (int) (AgencySettings::all()[self::EXPLAIN] ?? 0) === 1;
    }

    public static function setExplanations(bool $on): void
    {
        AgencySettings::set(self::EXPLAIN, $on ? 1 : 0);
    }

    /** Translating room messages for staff (COM-19). Off until a Super Admin turns it on. */
    public static function translationOn(): bool
    {
        return self::on() && (int) (AgencySettings::all()[self::TRANSLATE] ?? 0) === 1;
    }

    public static function setTranslation(bool $on): void
    {
        AgencySettings::set(self::TRANSLATE, $on ? 1 : 0);
    }

    /**
     * A message containing one of these goes to a person, not the assistant (COM-09).
     *
     * @return array<int, string>
     */
    public static function handoverWords(): array
    {
        $saved = AgencySettings::all()['ai.handover_words'] ?? null;

        return $saved === null ? config('ai.handover_words') : array_values(array_filter(array_map('trim', explode(',', $saved))));
    }
}
