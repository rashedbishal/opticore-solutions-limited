<?php

namespace App\Support\Security;

use App\Models\Admin;
use App\Support\Orders\OrderNotifications;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Emails a staff member when their account is used from a browser it has not
 * been used from before (SEC-05).
 */
class NewDeviceAlert
{
    private const COOKIE = 'opticore_device';

    public function __construct(private readonly OrderNotifications $notifications) {}

    public function handle(Login $event): void
    {
        if ($event->guard !== 'admin' || ! $event->user instanceof Admin) {
            return;
        }

        rescue(function () use ($event): void {
            $admin = $event->user;
            $device = (string) request()->cookie(self::COOKIE);

            if ($device === '') {
                $device = Str::random(40);
                Cookie::queue(Cookie::make(self::COOKIE, $device, 60 * 24 * 400, secure: request()->secure(), httpOnly: true, sameSite: 'lax'));
            }

            $devices = DB::connection('admin')->table('admin_known_devices')->where('admin_id', $admin->getKey());
            $hash = hash('sha256', $device);

            if ((clone $devices)->where('device_hash', $hash)->exists()) {
                return;
            }

            $first = ! $devices->exists();
            DB::connection('admin')->table('admin_known_devices')->insert(['admin_id' => $admin->getKey(), 'device_hash' => $hash, 'created_at' => now(), 'updated_at' => now()]);

            // The very first one is simply their own computer.
            if (! $first) {
                $this->notifications->sendNow($admin->email, $admin->name, 'New sign-in to your account', 'New sign-in', ['Your staff account was just used from a new browser, from '.request()->ip().'. If this was not you, change your password and tell an administrator.'], 'Open the admin panel', url('/admin'));
            }
        });
    }
}
