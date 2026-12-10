<?php

namespace App\Http\Middleware;

use App\Models\Employee;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * Notes that an employee is using the portal, at most once a minute.
 */
class TouchStaffPresence
{
    public function handle(Request $request, Closure $next): Response
    {
        $admin = $request->user('admin');

        if ($admin !== null && Cache::add("staff-seen:{$admin->getKey()}", true, 60)) {
            // A plain update: presence must not fill the change history or job timeline.
            Employee::query()->where('admin_id', $admin->getKey())->toBase()->update(['last_seen_at' => now()]);
        }

        return $next($request);
    }
}
