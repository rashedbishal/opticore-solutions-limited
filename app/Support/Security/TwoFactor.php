<?php

namespace App\Support\Security;

use App\Models\Admin;
use App\Support\AgencySettings;
use App\Support\Orders\OrderNotifications;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Two-factor sign-in for staff. Required for everyone by default (SEC-01); the mother admin can switch the requirement off.
 */
class TwoFactor
{
    private const REQUIRED_KEY = 'security.two_factor_required';

    private const SESSION_KEY = 'two_factor_passed';

    public static function required(): bool
    {
        // Mandatory for all staff unless the mother admin has switched it off (SEC-01).
        return (AgencySettings::all()[self::REQUIRED_KEY] ?? (config('security.two_factor_default') ? '1' : '0')) === '1';
    }

    public static function setRequired(bool $required): void
    {
        AgencySettings::set(self::REQUIRED_KEY, $required ? 1 : 0);
    }

    public static function enrolled(Admin $admin): bool
    {
        return $admin->getAttribute('two_factor_confirmed_at') !== null;
    }

    public static function passed(Request $request, Admin $admin): bool
    {
        return $request->session()->get(self::SESSION_KEY) === $admin->getKey();
    }

    public static function markPassed(Request $request, Admin $admin): void
    {
        $request->session()->put(self::SESSION_KEY, $admin->getKey());
    }

    /**
     * Turn it on once the person has proved their app works.
     *
     * @return array<int, string>|null the recovery codes, shown once
     */
    public function confirm(Admin $admin, string $secret, string $code): ?array
    {
        $step = Totp::verify($secret, $code);

        if ($step === null) {
            return null;
        }

        $codes = array_map(fn (): string => Str::lower(Str::random(5).'-'.Str::random(5)), range(1, 8));
        $admin->forceFill([
            'two_factor_secret' => encrypt($secret),
            'two_factor_recovery' => encrypt(array_map(fn (string $c): string => hash('sha256', $c), $codes)),
            'two_factor_confirmed_at' => now(),
            'two_factor_last_step' => $step,
        ])->save();

        return $codes;
    }

    /**
     * Accepts an app code, an emailed code or a recovery code, each only once.
     */
    public function check(Admin $admin, string $code): bool
    {
        $code = Str::lower(trim($code));
        $step = Totp::verify(decrypt($admin->getAttribute('two_factor_secret')), $code, $admin->getAttribute('two_factor_last_step'));

        if ($step !== null) {
            $admin->forceFill(['two_factor_last_step' => $step])->save();

            return true;
        }

        $emailed = Cache::get("two-factor-email:{$admin->getKey()}");

        if ($emailed !== null && hash_equals($emailed, hash('sha256', $code))) {
            Cache::forget("two-factor-email:{$admin->getKey()}");

            return true;
        }

        $recovery = decrypt($admin->getAttribute('two_factor_recovery'));
        $index = array_search(hash('sha256', $code), $recovery, true);

        if ($index === false) {
            return false;
        }

        unset($recovery[$index]);
        $admin->forceFill(['two_factor_recovery' => encrypt(array_values($recovery))])->save();

        return true;
    }

    /** SEC-02: a code by email when the phone is not at hand. */
    public function emailCode(Admin $admin, OrderNotifications $notifications): void
    {
        $code = (string) random_int(100000, 999999);
        Cache::put("two-factor-email:{$admin->getKey()}", hash('sha256', $code), now()->addMinutes(10));

        // Sent directly, not through the alerts list: a sign-in code must not be stored or held for a digest.
        $notifications->sendNow($admin->email, $admin->name, 'Your sign-in code', 'Your sign-in code', ["Your code is {$code}. It works once, for 10 minutes."], 'Open the admin panel', url('/admin'));
    }

    public function disable(Admin $admin): void
    {
        $admin->forceFill(['two_factor_secret' => null, 'two_factor_recovery' => null, 'two_factor_confirmed_at' => null, 'two_factor_last_step' => null])->save();
    }
}
