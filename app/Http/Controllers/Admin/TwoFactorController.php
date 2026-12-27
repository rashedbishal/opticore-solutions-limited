<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\Attendance\AttendanceClock;
use App\Support\Orders\OrderNotifications;
use App\Support\Security\Totp;
use App\Support\Security\TwoFactor;
use Endroid\QrCode\Builder\Builder;
use Endroid\QrCode\Writer\PngWriter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Setting up two-factor sign-in, and the code step after the password. Open to
 * any signed-in staff account, whatever its permissions.
 */
class TwoFactorController extends Controller
{
    public function __construct(private readonly TwoFactor $twoFactor) {}

    public function setup(Request $request): Response|RedirectResponse
    {
        $admin = $request->user('admin');
        $enrolled = TwoFactor::enrolled($admin);

        if ($enrolled && ! TwoFactor::passed($request, $admin)) {
            return redirect()->route('two-factor.challenge');
        }

        $secret = null;
        $qr = null;

        if (! $enrolled) {
            // Kept in the session until the first code proves the app has it.
            $secret = $request->session()->get('two_factor_setup') ?? Totp::newSecret();
            $request->session()->put('two_factor_setup', $secret);
            $qr = (new Builder)->build(writer: new PngWriter, data: Totp::uri($secret, $admin->email), size: 220)->getDataUri();
        }

        return Inertia::render('Security/TwoFactor', [
            'enrolled' => $enrolled,
            'secret' => $secret,
            'qr' => $qr,
            'recovery' => $request->session()->get('two_factor_codes'),
            'required' => TwoFactor::required(),
            'is_mother' => $admin->isMotherAdmin(),
        ]);
    }

    public function confirm(Request $request): RedirectResponse
    {
        $validated = $request->validate(['code' => ['required', 'string']]);
        $admin = $request->user('admin');
        $secret = $request->session()->get('two_factor_setup');
        $codes = $secret === null || TwoFactor::enrolled($admin) ? null : $this->twoFactor->confirm($admin, $secret, $validated['code']);

        if ($codes === null) {
            throw ValidationException::withMessages(['code' => 'That code is not right. Check the time on your phone and try the newest code.']);
        }

        $request->session()->forget('two_factor_setup');
        TwoFactor::markPassed($request, $admin);

        return back()->with('two_factor_codes', $codes);
    }

    public function disable(Request $request): RedirectResponse
    {
        $validated = $request->validate(['password' => ['required', 'string']]);
        $admin = $request->user('admin');

        abort_unless(TwoFactor::passed($request, $admin), 403);

        if (! Hash::check($validated['password'], $admin->password)) {
            throw ValidationException::withMessages(['password' => 'That password is not right.']);
        }

        $this->twoFactor->disable($admin);

        return back();
    }

    public function requireForAll(Request $request): RedirectResponse
    {
        $validated = $request->validate(['required' => ['required', 'boolean']]);
        $admin = $request->user('admin');

        // Only someone who has it working may demand it of everyone.
        abort_unless($admin->isMotherAdmin() && TwoFactor::enrolled($admin) && TwoFactor::passed($request, $admin), 403);

        TwoFactor::setRequired((bool) $validated['required']);

        return back();
    }

    public function challenge(Request $request): Response|RedirectResponse
    {
        $admin = $request->user('admin');

        if (! TwoFactor::enrolled($admin) || TwoFactor::passed($request, $admin)) {
            return redirect()->route('admin.home');
        }

        return Inertia::render('Security/Challenge');
    }

    public function verify(Request $request): RedirectResponse
    {
        $validated = $request->validate(['code' => ['required', 'string', 'max:30']]);
        $admin = $request->user('admin');

        if (! TwoFactor::enrolled($admin) || ! $this->twoFactor->check($admin, $validated['code'])) {
            throw ValidationException::withMessages(['code' => 'That code is not right.']);
        }

        $request->session()->regenerate();
        TwoFactor::markPassed($request, $admin);

        // A staff-portal sign-in waited for this code before starting the day's attendance.
        if ($request->session()->pull('attendance_start_after_code')) {
            app(AttendanceClock::class)->onSignIn($admin, $request->ip());
        }

        return redirect()->intended(route('admin.home'));
    }

    public function email(Request $request, OrderNotifications $notifications): RedirectResponse
    {
        $admin = $request->user('admin');
        abort_unless(TwoFactor::enrolled($admin), 404);

        $this->twoFactor->emailCode($admin, $notifications);

        return back()->with('success', 'We emailed you a code.');
    }
}
