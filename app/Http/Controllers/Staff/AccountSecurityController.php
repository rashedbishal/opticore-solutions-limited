<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Support\Orders\OrderNotifications;
use App\Support\Security\AccountLock;
use Illuminate\Auth\Passwords\PasswordBroker;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff password reset, forced change and unlocking. The mother admin is not
 * offered email reset: `admin:reset-mother-admin-credentials` stays their way
 * back in.
 */
class AccountSecurityController extends Controller
{
    public function forgot(): Response
    {
        return Inertia::render('Staff/ForgotPassword');
    }

    public function sendReset(Request $request, OrderNotifications $notifications): RedirectResponse
    {
        $validated = $request->validate(['email' => ['required', 'email']]);
        $admin = Admin::query()->where('email', Str::lower($validated['email']))->whereNull('disabled_at')->where('is_super_admin', false)->first();

        if ($admin !== null) {
            /** @var PasswordBroker $broker */
            $broker = Password::broker('admins');

            if (! $broker->getRepository()->recentlyCreatedToken($admin)) {
                $token = $broker->createToken($admin);
                rescue(fn () => $notifications->sendNow($admin->email, $admin->name, 'Reset your password', 'Reset your password', ['Open the link within an hour to choose a new password. If you did not ask for this, ignore it.'], 'Choose a new password', route('staff.password.reset', ['token' => $token, 'email' => $admin->email])));
            }
        }

        // The same answer either way, so this cannot be used to find accounts.
        return back()->with('success', 'If that address has a staff account, we have emailed a link.');
    }

    public function reset(Request $request, string $token): Response
    {
        return Inertia::render('Staff/ResetPassword', ['token' => $token, 'email' => (string) $request->query('email')]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', PasswordRule::defaults()],
        ]);

        $status = Password::broker('admins')->reset(
            $validated + ['disabled_at' => null, 'is_super_admin' => false],
            function (Admin $admin, string $password): void {
                $admin->forceFill(['password' => Hash::make($password), 'remember_token' => Str::random(60), 'password_changed_at' => now(), 'must_change_password' => false])->save();
                AccountLock::unlock($admin, 'Unlocked by a password reset');
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => 'That link is wrong or has expired. Ask for a new one.']);
        }

        return redirect()->route('staff.login')->with('success', 'Password changed. Sign in with the new one.');
    }

    public function unlock(Request $request, int $admin): RedirectResponse
    {
        AccountLock::unlock(Admin::query()->findOrFail($admin), 'Unlocked by its owner with the emailed link');

        return redirect()->route('staff.login')->with('success', 'Your account is unlocked.');
    }

    public function expired(): Response
    {
        return Inertia::render('Staff/PasswordExpired', ['first' => (bool) request()->user('admin')?->must_change_password]);
    }

    public function renew(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', 'different:current_password', PasswordRule::defaults()],
        ]);
        $admin = $request->user('admin');

        if (! Hash::check($validated['current_password'], $admin->password)) {
            throw ValidationException::withMessages(['current_password' => 'That is not your current password.']);
        }

        $admin->forceFill(['password' => Hash::make($validated['password']), 'password_changed_at' => now(), 'must_change_password' => false])->save();
        // Keep this session signed in: its stamp includes the old password.
        $request->session()->put('admin_security_stamp', $admin->securityStamp());

        return redirect()->route('admin.home');
    }

    /**
     * Super Admins: locked accounts, and unlocking them.
     */
    public function locked(Request $request): Response
    {
        abort_unless($request->user('admin')->isMotherAdmin() || $request->user('admin')->full_access, 403);

        return Inertia::render('Admin/Security/Locked', [
            'accounts' => Admin::query()->whereNotNull('locked_at')->orderBy('name')->get()->map(fn (Admin $a): array => ['id' => $a->id, 'name' => $a->name, 'email' => $a->email])->all(),
        ]);
    }

    public function unlockByAdmin(Request $request, int $admin): RedirectResponse
    {
        abort_unless($request->user('admin')->isMotherAdmin() || $request->user('admin')->full_access, 403);

        AccountLock::unlock(Admin::query()->findOrFail($admin), 'Unlocked by '.$request->user('admin')->name);

        return back()->with('success', 'Unlocked.');
    }
}
