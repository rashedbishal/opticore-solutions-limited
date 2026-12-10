<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * For the client API: the token must belong to a client (not staff), and that
 * client becomes the signed-in `web` user so the company filter applies exactly
 * as it does on the website.
 */
class ClientApiUser
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User || $user->company_id === null || $user->email_verified_at === null) {
            return response()->json(['message' => 'This token cannot use the client API.'], 403);
        }

        Auth::guard('web')->setUser($user);

        return $next($request);
    }
}
