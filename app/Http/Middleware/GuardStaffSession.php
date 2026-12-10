<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Two things for a signed-in staff member: a locked screen stays locked until
 * the PIN is entered, and sensitive actions need the password again.
 */
class GuardStaffSession
{
    public function handle(Request $request, Closure $next): Response
    {
        $admin = $request->user('admin');

        if ($admin === null) {
            return $next($request);
        }

        if ($request->session()->get('screen_locked') === $admin->getKey()
            && ! $request->is('screen/*', 'two-factor/*', 'staff/logout', 'admin/logout', 'broadcasting/auth')) {
            return redirect()->to('/screen/locked', 303);
        }

        if (config('security.confirm_sensitive') && ! $request->isMethodSafe() && $request->routeIs(...config('security.sensitive_routes'))) {
            $confirmed = (int) $request->session()->get('password_confirmed_for_'.$admin->getKey(), 0);

            if ($confirmed < now()->subMinutes((int) config('security.confirm_minutes'))->getTimestamp()) {
                // They come back to the page they were on and press the button again.
                $request->session()->put('confirm_return_to', url()->previous());

                // 303 so the browser follows with a plain GET, whatever the method was.
                return redirect()->to('/screen/confirm-password', 303);
            }
        }

        return $next($request);
    }
}
