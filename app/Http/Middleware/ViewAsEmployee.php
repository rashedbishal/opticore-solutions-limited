<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * A Super Admin looking at an employee's portal (SA-08, SA-09): strictly
 * read-only, and only the listed pages. Chat, rooms, alerts and news are left
 * out because opening them marks things as read in the employee's name.
 */
class ViewAsEmployee
{
    public const KEY = 'view_as_admin_id';

    private const PAGES = ['staff.home', 'staff.profile', 'staff.tasks', 'staff.attendance', 'staff.leave', 'staff.evaluations', 'staff.payslips', 'staff.documents', 'staff.expenses', 'staff.org-chart'];

    public function handle(Request $request, Closure $next): Response
    {
        $viewer = $request->user('admin');
        $targetId = $request->session()->get(self::KEY);

        if ($targetId === null || $viewer === null) {
            return $next($request);
        }

        // Only while the viewer still has the right to, and never for another Super Admin.
        $target = $viewer->isMotherAdmin() || $viewer->full_access ? Admin::query()->find($targetId) : null;

        if ($target === null || $target->isMotherAdmin() || $target->full_access) {
            $request->session()->forget(self::KEY);

            return $next($request);
        }

        abort_unless($request->isMethodSafe(), 403, 'You are only viewing. Nothing can be changed.');
        abort_unless($request->routeIs(...self::PAGES), 403, 'This page is not shown while viewing as someone else.');

        // For this request only; the session still belongs to the viewer.
        Auth::guard('admin')->setUser($target);
        $request->attributes->set('viewing_as', $target->name);

        try {
            return $next($request);
        } finally {
            Auth::guard('admin')->setUser($viewer);
        }
    }
}
