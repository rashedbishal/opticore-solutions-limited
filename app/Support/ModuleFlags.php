<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Per-module on/off switches for the admin area (ARC-03). Switching a module off
 * hides it and refuses its pages for everyone; nothing is deleted.
 */
class ModuleFlags
{
    /** Never switched off, or nobody could switch anything back on (and the emergency controls are needed most when something is wrong). */
    public const ALWAYS_ON = ['dashboard', 'configuration', 'users', 'emergency'];

    public static function off(string $module): bool
    {
        return in_array($module, self::disabled(), true);
    }

    /**
     * Memoised: one admin page asks about every module (menu, sections), and each
     * ask would otherwise be a cache read.
     *
     * @return array<int, string>
     */
    public static function disabled(): array
    {
        // (a switch saved before a module became always-on does not count)
        return Cache::memo()->rememberForever('module_flags_off', fn (): array => DB::table('module_flags')->where('enabled', false)->whereNotIn('module', self::ALWAYS_ON)->pluck('module')->all());
    }

    public static function set(string $module, bool $enabled): void
    {
        if (in_array($module, self::ALWAYS_ON, true)) {
            return;
        }

        DB::table('module_flags')->updateOrInsert(['module' => $module], ['enabled' => $enabled, 'updated_at' => now(), 'created_at' => now()]);
        // Through memo(), so the copy held for this request is dropped too.
        Cache::memo()->forget('module_flags_off');
    }
}
