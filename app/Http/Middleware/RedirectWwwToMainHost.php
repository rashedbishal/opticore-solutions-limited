<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sends `www.` visitors to the site's own address (APP_URL). Pages are built with links to that address and the
 * security policy only allows scripts from the page's own host, so a page opened on `www.` stayed blank.
 * Only GET and HEAD: a form post or a payment gateway's callback is never redirected.
 */
class RedirectWwwToMainHost
{
    public function handle(Request $request, Closure $next): Response
    {
        $url = rtrim((string) config('app.url'), '/');
        $host = strtolower((string) parse_url($url, PHP_URL_HOST));

        if ($host !== '' && $request->isMethodSafe() && strtolower($request->getHost()) === 'www.'.$host) {
            return redirect()->away($url.$request->getRequestUri(), 301);
        }

        return $next($request);
    }
}
