<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Support\Clients\EmailVerificationCodes;
use Illuminate\Auth\Events\Verified;
use Illuminate\Foundation\Auth\EmailVerificationRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class VerifyEmailController extends Controller
{
    public function __invoke(EmailVerificationRequest $request): RedirectResponse
    {
        if ($request->user()->hasVerifiedEmail()) {
            return redirect()->intended('/');
        }

        if ($request->user()->markEmailAsVerified()) {
            event(new Verified($request->user()));
        }

        return redirect()->intended('/?verified=1');
    }

    public function notice(Request $request): RedirectResponse|Response
    {
        return $request->user()->hasVerifiedEmail()
            ? redirect()->intended('/')
            : Inertia::render('Auth/VerifyEmail', ['status' => session('status')]);
    }

    public function resend(Request $request): RedirectResponse
    {
        if ($request->user()->hasVerifiedEmail()) {
            return redirect()->intended('/');
        }

        $wait = app(EmailVerificationCodes::class)->send($request->user());

        if ($wait > 0) {
            return back()->withErrors(['code' => "Please wait {$wait} seconds before asking for a new code."]);
        }

        return back()->with('status', 'verification-code-sent');
    }

    public function verifyCode(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->hasVerifiedEmail()) {
            return redirect()->intended('/');
        }

        $validated = $request->validate([
            'code' => ['required', 'string', 'regex:/^\d{'.(int) config('email_verification.length').'}$/'],
        ], ['code.regex' => 'Enter the '.(int) config('email_verification.length').'-digit code from your email.']);

        $result = app(EmailVerificationCodes::class)->verify($user, $validated['code']);

        if ($result === EmailVerificationCodes::VERIFIED) {
            return redirect()->intended('/?verified=1');
        }

        return back()->withErrors(['code' => match ($result) {
            EmailVerificationCodes::EXPIRED => 'That code has expired. Request a new one.',
            EmailVerificationCodes::LOCKED => 'Too many wrong tries. Request a new code.',
            EmailVerificationCodes::MISSING => 'No code was sent yet. Request a new one.',
            default => 'That code is not correct.',
        }]);
    }
}
