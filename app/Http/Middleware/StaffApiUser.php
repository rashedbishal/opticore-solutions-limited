<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use App\Models\Employee;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * For the staff API: the token must belong to a working employee's account.
 */
class StaffApiUser
{
    public function handle(Request $request, Closure $next): Response
    {
        $admin = $request->user();

        if (! $admin instanceof Admin || $admin->disabled_at !== null || ! Employee::query()->where('admin_id', $admin->getKey())->whereIn('status', ['active', 'offboarding'])->exists()) {
            return response()->json(['message' => 'This token cannot use the staff API.'], 403);
        }

        Auth::guard('admin')->setUser($admin);

        return $next($request);
    }
}
