<?php

namespace App\Http\Middleware;

use App\Models\AuditLog;
use App\Models\EditPermission;
use App\Support\Security\ActionReasons;
use App\Support\Security\PreviousEditor;
use App\Support\Security\Sessions;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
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

        $token = $request->session()->get(Sessions::KEY);

        if (is_string($token) && Sessions::ended($token)) {
            Auth::guard('admin')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->to('/staff/login', 303)->with('error', 'This sign-in was ended from another device.');
        }

        $viewOnly = false;

        if ($request->session()->get('screen_locked') === $admin->getKey()
            && ! $request->is('screen/*', 'two-factor/*', 'staff/logout', 'admin/logout', 'broadcasting/auth')) {
            // An ordinary page view is still served, so the lock card sits over the screen the person was on.
            // Everything else (any change, an export, a download, a data request) stays blocked until the PIN.
            if ($request->isMethod('GET') && ! $request->routeIs(...config('security.export_routes'))) {
                $viewOnly = true;
            } else {
                return redirect()->to('/screen/locked', 303);
            }
        }

        $sensitive = ($request->routeIs(...config('security.sensitive_routes')) && ! $request->isMethodSafe())
            || $request->routeIs(...config('security.sensitive_downloads'));

        if (config('security.confirm_sensitive') && $sensitive) {
            $confirmed = (int) $request->session()->get('password_confirmed_for_'.$admin->getKey(), 0);

            if ($confirmed < now()->subMinutes((int) config('security.confirm_minutes'))->getTimestamp()) {
                // A screen of the CMS asks for the password in a box on the same page and then sends the change again,
                // so nothing typed is lost; everything else is sent to the confirm page.
                // (a download is fetched in the background, so it is answered the same way)
                if ($request->header('X-Inertia') || ($request->isMethodSafe() && $request->expectsJson())) {
                    return response()->json(['password_confirmation_required' => true], 423);
                }

                // They come back to the page they were on and press the button again.
                $request->session()->put('confirm_return_to', url()->previous());

                // 303 so the browser follows with a plain GET, whatever the method was.
                return redirect()->to('/screen/confirm-password', 303);
            }
        }

        // Every export of data is recorded (SEC-16).
        if ($request->routeIs(...config('security.export_routes'))) {
            AuditLog::on('admin')->create([
                'occurred_at' => now(),
                'actor_type' => 'admin',
                'actor_id' => $admin->getKey(),
                'actor_name' => $admin->name,
                'action' => 'exported',
                'auditable_type' => 'export',
                'auditable_id' => mb_substr($request->path(), 0, 255),
                'ip_address' => $request->ip(),
            ]);
        }

        $route = $request->route()?->getName();

        if ($route !== null && ! $request->isMethodSafe() && in_array($route, ActionReasons::required(), true)) {
            // One reason, one action: it is used up here.
            $given = $request->session()->pull('action_reason');

            if (! is_array($given) || $given['route'] !== $route || $given['admin'] !== $admin->getKey()) {
                $request->session()->put('reason_for', $route);
                $request->session()->put('reason_return_to', url()->previous());

                return redirect()->to('/screen/reason', 303);
            }

            AuditLog::on('admin')->create([
                'occurred_at' => now(),
                'actor_type' => 'admin',
                'actor_id' => $admin->getKey(),
                'actor_name' => $admin->name,
                'action' => 'reason given',
                'auditable_type' => ActionReasons::ACTIONS[$route] ?? $route,
                'auditable_id' => mb_substr($request->path(), 0, 255),
                'reason' => $given['text'],
                'ip_address' => $request->ip(),
            ]);
        }

        $permission = $request->isMethodSafe() ? true : app(PreviousEditor::class)->check($request, $admin);

        if ($permission === false) {
            return back(303)->with('success', 'Another Super Admin changed this last. They have been asked to approve; try again once they do.');
        }

        $response = $next($request);

        // While locked, only a page may come back: not a file, not data.
        if ($viewOnly) {
            $isPage = $response->headers->has('X-Inertia')
                || $response->isRedirection()
                || str_contains((string) $response->headers->get('Content-Type'), 'text/html');

            if (! $isPage) {
                return redirect()->to('/screen/locked', 303);
            }
        }

        // An approval is for one change: used only when that change went through.
        if ($permission instanceof EditPermission && $response->getStatusCode() < 400 && ! $request->session()->has('errors')) {
            $permission->update(['status' => 'used']);
        }

        return $response;
    }
}
