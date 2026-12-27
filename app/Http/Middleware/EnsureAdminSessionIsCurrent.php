<?php

namespace App\Http\Middleware;

use App\Support\Attendance\AttendanceClock;
use App\Support\Security\TwoFactor;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminSessionIsCurrent
{
    /**
     * Force-logout a regular admin whose authentication-relevant state
     * (password, full access, or permissions) has changed since their
     * session began — e.g. the mother admin changed their password or
     * role while they were logged in.
     *
     * The mother admin is exempt: nobody else can change their password
     * or permissions, and they may freely change their own password
     * without being signed out.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $admin = Auth::guard('admin')->user();

        // Two-step sign-in, for the mother admin too.
        if ($admin && ! $request->is('two-factor/*', 'staff/logout', 'admin/logout')) {
            if (TwoFactor::enrolled($admin) && ! TwoFactor::passed($request, $admin)) {
                return redirect()->guest(route('two-factor.challenge'));
            }

            if (! TwoFactor::enrolled($admin) && TwoFactor::required()) {
                return redirect()->route('two-factor.setup');
            }
        }

        // Passwords are changed every so often (SEC-09).
        $days = (int) config('security.password_days');
        $changed = $admin?->getAttribute('password_changed_at');

        $expired = $days > 0 && $changed !== null && Carbon::parse($changed)->lt(now()->subDays($days));

        if ($admin && ($expired || $admin->must_change_password)
            && ! $request->is('two-factor/*', 'staff/password-expired', 'staff/logout', 'admin/logout')) {
            return redirect()->route('staff.password.expired');
        }

        if (! $admin || $admin->is_super_admin) {
            return $next($request);
        }

        // A switched-off account (for example, an employee who left) is signed out at once.
        if ($admin->disabled_at !== null) {
            Auth::guard('admin')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('admin.login')->with('error', 'This account has been switched off.');
        }

        // Ending the working day (or the office end time passing) signs the employee out.
        if (app(AttendanceClock::class)->dayEnded($admin)) {
            Auth::guard('admin')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('staff.login')->with('success', 'Your working day has ended. See you tomorrow.');
        }

        $sessionKey = 'admin_security_stamp';
        $currentStamp = $admin->securityStamp();

        if (! $request->session()->has($sessionKey)) {
            $request->session()->put($sessionKey, $currentStamp);

            return $next($request);
        }

        if ($request->session()->get($sessionKey) !== $currentStamp) {
            Auth::guard('admin')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('admin.login')
                ->with('error', 'Your account was updated by an administrator. Please log in again.');
        }

        return $next($request);
    }
}
