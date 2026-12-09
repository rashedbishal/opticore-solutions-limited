<?php

namespace App\Http\Middleware;

use App\Models\Company;
use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Signs a client out as soon as staff suspend their company (Tier 2 CLI-21),
 * so a block takes effect on the next request, not only at the next sign-in.
 * Staff (`admin` guard) are not affected.
 */
class EnsureClientCompanyIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = Auth::guard('web')->user();

        if ($user instanceof User && $user->company_id !== null) {
            $status = Company::withTrashed()->whereKey($user->company_id)->value('status');

            if ($status === Company::STATUS_SUSPENDED) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                return redirect()->route('login')->withErrors([
                    'email' => 'This account has been suspended. Please contact support.',
                ]);
            }
        }

        return $next($request);
    }
}
