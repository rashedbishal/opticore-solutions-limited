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
    /** Never switched off, or nobody could switch anything back on. */
    public const ALWAYS_ON = ['dashboard', 'configuration', 'users'];

    public static function off(string $module): bool
    {
        return in_array($module, self::disabled(), true);
    }

    /**
     * @return array<int, string>
     */
    public static function disabled(): array
    {
        return Cache::rememberForever('module_flags_off', fn (): array => DB::table('module_flags')->where('enabled', false)->pluck('module')->all());
    }

    public static function set(string $module, bool $enabled): void
    {
        if (in_array($module, self::ALWAYS_ON, true)) {
            return;
        }

        DB::table('module_flags')->updateOrInsert(['module' => $module], ['enabled' => $enabled, 'updated_at' => now(), 'created_at' => now()]);
        Cache::forget('module_flags_off');
    }
}
