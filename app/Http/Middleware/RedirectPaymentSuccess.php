<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The gateway's shared success callback ends on the profile page with a "payment successful" notice waiting in the session. That
 * callback cannot be changed, so the profile address hands such a visit on to the thank-you page (the notice goes along).
 * Only a visit that arrives with the notice is handed on: the thank-you page keeps what it shows in a normal session key, so
 * its own link to the profile is not sent back.
 */
class RedirectPaymentSuccess
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->isMethod('GET') && $request->hasSession() && is_array($request->session()->get('payment_success'))) {
            $request->session()->reflash();

            return redirect('/services/thank-you');
        }

        return $next($request);
    }
}
