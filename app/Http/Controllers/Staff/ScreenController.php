<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Support\Orders\OrderNotifications;
use App\Support\Security\ActionReasons;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Password re-confirmation, the screen lock and "report a problem".
 */
class ScreenController extends Controller
{
    public function confirm(): Response
    {
        return Inertia::render('Security/Unlock', ['mode' => 'password']);
    }

    public function confirmed(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate(['secret' => ['required', 'string']]);
        $admin = $request->user('admin');

        if (! Hash::check($validated['secret'], $admin->password)) {
            throw ValidationException::withMessages(['secret' => 'That password is not right.']);
        }

        $request->session()->put('password_confirmed_for_'.$admin->getKey(), now()->getTimestamp());

        if ($request->expectsJson()) {
            return response()->json(['confirmed' => true]);
        }

        return redirect()->to($request->session()->pull('confirm_return_to', '/admin'))->with('success', 'Confirmed. Press the button again.');
    }

    public function reason(Request $request): Response|RedirectResponse
    {
        $route = $request->session()->get('reason_for');

        return $route === null
            ? redirect()->to('/admin')
            : Inertia::render('Security/Reason', ['action' => ActionReasons::ACTIONS[$route] ?? 'This action']);
    }

    public function giveReason(Request $request): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:500']]);
        $route = $request->session()->get('reason_for');
        abort_if($route === null, 422);

        $request->session()->put('action_reason', ['route' => $route, 'admin' => $request->user('admin')->getKey(), 'text' => $validated['reason']]);
        $request->session()->forget('reason_for');

        return redirect()->to($request->session()->pull('reason_return_to', '/admin'))->with('success', 'Noted. Press the button again.');
    }

    public function reasonList(Request $request): Response
    {
        $admin = $request->user('admin');
        abort_unless($admin->isMotherAdmin() || $admin->full_access, 403);

        return Inertia::render('Security/ReasonList', ['actions' => ActionReasons::ACTIONS, 'required' => ActionReasons::required()]);
    }

    public function saveReasonList(Request $request): RedirectResponse
    {
        $admin = $request->user('admin');
        abort_unless($admin->isMotherAdmin() || $admin->full_access, 403);

        ActionReasons::set($request->validate(['required' => ['present', 'array'], 'required.*' => ['string']])['required']);

        return back()->with('success', 'Saved.');
    }

    public function settings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'minutes' => ['required', 'integer', 'in:0,1,5,15,30,60'],
            'pin' => ['nullable', 'digits_between:4,8'],
            'password' => ['required', 'string'],
        ]);
        $admin = $request->user('admin');

        if (! Hash::check($validated['password'], $admin->password)) {
            throw ValidationException::withMessages(['password' => 'That password is not right.']);
        }

        if ($validated['minutes'] > 0 && empty($validated['pin']) && $admin->getAttribute('screen_pin') === null) {
            throw ValidationException::withMessages(['pin' => 'Choose a PIN of 4 to 8 digits.']);
        }

        $admin->forceFill(['screen_lock_minutes' => $validated['minutes']] + (empty($validated['pin']) ? [] : ['screen_pin' => Hash::make($validated['pin'])]))->save();

        return back()->with('success', 'Saved.');
    }

    public function lock(Request $request): RedirectResponse|JsonResponse
    {
        $admin = $request->user('admin');
        $locked = $admin->getAttribute('screen_pin') !== null;

        if ($locked) {
            $request->session()->put('screen_locked', $admin->getKey());
            $request->session()->put('screen_return_to', url()->previous());
            $request->session()->forget('screen_pin_tries');
        }

        // The page asks in the background and shows the lock over the screen the person is on.
        if ($request->expectsJson()) {
            return response()->json(['locked' => $locked]);
        }

        return redirect()->to('/screen/locked', 303);
    }

    public function locked(Request $request): Response|RedirectResponse
    {
        if ($request->session()->get('screen_locked') !== $request->user('admin')->getKey()) {
            return redirect()->to('/admin');
        }

        return Inertia::render('Security/Unlock', ['mode' => 'pin']);
    }

    public function unlock(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $request->validate(['secret' => ['required', 'string', 'max:20']]);
        $admin = $request->user('admin');

        if (! Hash::check($validated['secret'], (string) $admin->getAttribute('screen_pin'))) {
            $tries = (int) $request->session()->increment('screen_pin_tries');

            // A short PIN gets few guesses: after five, sign in properly again.
            if ($tries >= 5) {
                Auth::guard('admin')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                if ($request->expectsJson()) {
                    return response()->json(['redirect' => route('staff.login'), 'message' => 'Too many wrong PINs. Sign in again.'], 401);
                }

                return redirect()->route('staff.login')->with('error', 'Too many wrong PINs. Sign in again.');
            }

            throw ValidationException::withMessages(['secret' => 'That PIN is not right.']);
        }

        $request->session()->forget(['screen_locked', 'screen_pin_tries']);

        if ($request->expectsJson()) {
            $request->session()->forget('screen_return_to');

            return response()->json(['unlocked' => true]);
        }

        return redirect()->to($request->session()->pull('screen_return_to', '/admin'));
    }

    public function report(Request $request, OrderNotifications $notifications): RedirectResponse
    {
        $validated = $request->validate(['message' => ['required', 'string', 'max:2000']]);
        $from = $request->user('admin');

        Admin::query()->whereNull('disabled_at')->get()->filter(fn (Admin $a): bool => $a->isMotherAdmin() || $a->full_access)
            ->each(fn (Admin $a) => $notifications->toStaff($a, "Problem reported by {$from->name}", 'A problem was reported', [$validated['message']], 'Open the admin panel', url('/admin')));

        return back()->with('success', 'Thank you. It was sent to the administrators.');
    }
}
