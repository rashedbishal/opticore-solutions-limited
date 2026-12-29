<?php

namespace App\Support\Security;

use App\Models\Admin;
use App\Support\Audit\AuditLogger;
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

        // Counted in the database in one statement: guesses that arrive together cannot be counted as one.
        $row = $admin->getConnection()->selectOne('update '.$admin->getTable().' set failed_logins = coalesce(failed_logins, 0) + 1 where id = ? returning failed_logins', [$admin->getKey()], false);
        $failures = (int) ($row->failed_logins ?? 1);
        $lock = $failures >= (int) config('security.lock_after');

        if ($lock) {
            Admin::query()->whereKey($admin->getKey())->toBase()->update(['locked_at' => now()]);
        }

        if ($lock) {
            // (a query-builder update is not seen by the automatic history, so it is written here)
            rescue(fn () => app(AuditLogger::class)->record($admin, 'locked', [], ['locked_at' => now()->toDateTimeString()], "Locked after {$failures} wrong passwords"));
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

    /** @param  string  $how  who or what opened it, for the history */
    public static function unlock(Admin $admin, string $how = 'Unlocked'): void
    {
        $wasLocked = $admin->getAttribute('locked_at') !== null;

        Admin::query()->whereKey($admin->getKey())->toBase()->update(['failed_logins' => 0, 'locked_at' => null]);

        if ($wasLocked) {
            rescue(fn () => app(AuditLogger::class)->record($admin, 'unlocked', ['locked_at' => (string) $admin->getAttribute('locked_at')], [], $how));
        }
    }
}
