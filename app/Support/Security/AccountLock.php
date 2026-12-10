<?php

namespace App\Support\Security;

use App\Models\Admin;
use App\Support\Orders\OrderNotifications;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Facades\URL;

/**
 * Locks a staff account after too many wrong passwords. It is opened by the
 * link emailed to the owner, or by a Super Admin. The mother admin is never
 * locked: nobody is above them, so anyone knowing the address could keep them
 * out. The request-rate limits still apply to them.
 */
class AccountLock
{
    public function __construct(private readonly OrderNotifications $notifications) {}

    public function failed(Failed $event): void
    {
        $admin = $event->user;

        if ($event->guard !== 'admin' || ! $admin instanceof Admin || $admin->isMotherAdmin()) {
            return;
        }

        $failures = (int) $admin->getAttribute('failed_logins') + 1;
        $lock = $failures >= (int) config('security.lock_after');

        Admin::query()->whereKey($admin->getKey())->toBase()->update(['failed_logins' => $failures] + ($lock ? ['locked_at' => now()] : []));

        if ($lock) {
            rescue(fn () => $this->notifications->sendNow(
                $admin->email, $admin->name, 'Your account is locked', 'Account locked',
                ['There were '.$failures.' wrong passwords, so your account is locked. If it was you, open the link below within a day. If it was not, tell an administrator.'],
                'Unlock my account', URL::temporarySignedRoute('staff.unlock', now()->addDay(), ['admin' => $admin->getKey()]),
            ));
        }
    }

    public function succeeded(Login $event): void
    {
        if ($event->guard === 'admin' && $event->user instanceof Admin && (int) $event->user->getAttribute('failed_logins') > 0) {
            Admin::query()->whereKey($event->user->getKey())->toBase()->update(['failed_logins' => 0]);
        }
    }

    public static function unlock(Admin $admin): void
    {
        Admin::query()->whereKey($admin->getKey())->toBase()->update(['failed_logins' => 0, 'locked_at' => null]);
    }
}
