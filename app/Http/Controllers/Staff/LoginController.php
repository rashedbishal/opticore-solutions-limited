<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Support\Attendance\AttendanceClock;
use App\Support\Security\TwoFactor;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The employee portal's own sign-in page (Tier 0 ORG-03 B). It uses the same
 * staff accounts and the same `admin` guard as the CMS login; it only differs in
 * where it lands (the portal, not the CMS) and how it looks.
 */
class LoginController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('Staff/Login');
    }

    public function store(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required'],
        ]);

        if (! Auth::guard('admin')->attempt($credentials + ['disabled_at' => null, 'locked_at' => null])) {
            return back()->withErrors([
                'email' => 'The provided credentials do not match our records.',
            ])->onlyInput('email');
        }

        $request->session()->regenerate();

        // Someone who still has a two-step code to enter is checked now (the office rule), but their day starts only once
        // the code is right (TwoFactorController::verify).
        $admin = Auth::guard('admin')->user();
        $codeToCome = TwoFactor::enrolled($admin) && ! TwoFactor::passed($request, $admin);

        if ($message = app(AttendanceClock::class)->onSignIn($admin, $request->ip(), ! $codeToCome)) {
            Auth::guard('admin')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return back()->withErrors(['email' => $message])->onlyInput('email');
        }

        if ($codeToCome) {
            $request->session()->put('attendance_start_after_code', true);
        }

        $email = Str::lower($request->string('email'));
        RateLimiter::clear(md5('admin-login'.$email.'|'.$request->ip()));
        RateLimiter::clear(md5('admin-login'.'account:'.$email));

        return redirect()->intended(route('staff.home'));
    }

    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('admin')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('staff.login');
    }
}
