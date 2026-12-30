<?php

use App\Models\User;

it('always sets the baseline security headers', function () {
    $this->get('/about-us')
        ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
});

it('does not send a CSP or HSTS header outside production', function () {
    $response = $this->get('/about-us');

    expect($response->headers->has('Content-Security-Policy'))->toBeFalse();
    expect($response->headers->has('Strict-Transport-Security'))->toBeFalse();
});

it('sends a CSP and HSTS header in production that allowlists every required integration', function () {
    app()->instance('env', 'production');

    try {
        $response = $this->get('/about-us');
    } finally {
        app()->instance('env', 'testing');
    }

    $response->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

    $csp = $response->headers->get('Content-Security-Policy');

    expect($csp)->not->toBeNull();
    expect($csp)->toContain("default-src 'self'");
    expect($csp)->toContain('https://pay.google.com');
    expect($csp)->toContain('https://sandbox.sslcommerz.com');
    expect($csp)->toContain('https://securepay.sslcommerz.com');
    // Live (non-sandbox) SSLCommerz embedded-checkout traffic spans two
    // more domains than the API/sandbox ones: seamless-epay.sslcommerz.com
    // serves the embed.min.js bootstrap script, and pay.sslcommerz.com is
    // the actual payment-form iframe it opens. Missing either blocks the
    // live payment popup in production only, since CSP is disabled locally
    // — and sandbox-mode testing never exercises either domain.
    expect($csp)->toContain('https://seamless-epay.sslcommerz.com');
    expect($csp)->toContain('https://pay.sslcommerz.com');
    expect($csp)->toContain('https://fonts.googleapis.com');
    expect($csp)->toContain('https://www.google.com');
    expect($csp)->toContain("object-src 'none'");
    expect($csp)->toContain("frame-ancestors 'self'");
});

it('allows the Cloudflare Web Analytics beacon to load and to report', function () {
    app()->instance('env', 'production');

    try {
        $response = $this->get('/about-us');
    } finally {
        app()->instance('env', 'testing');
    }

    // Split into directives so each origin is checked in the right one,
    // not just anywhere in the header.
    $directives = collect(explode(';', (string) $response->headers->get('Content-Security-Policy')))
        ->map(fn (string $directive): string => trim($directive))
        ->keyBy(fn (string $directive): string => strtok($directive, ' '));

    // Cloudflare injects beacon.min.js from this host into proxied pages.
    expect($directives['script-src'])->toContain('https://static.cloudflareinsights.com')
        // ...and the beacon posts its measurements here.
        ->and($directives['connect-src'])->toContain('https://cloudflareinsights.com')
        // Nothing else got loosened along the way.
        ->and($directives['script-src'])->not->toContain("'unsafe-inline'")
        ->and($directives['script-src'])->not->toContain("'unsafe-eval'")
        ->and($directives['default-src'])->toBe("default-src 'self'");
});

it('widens frame-src to any HTTPS origin on the checkout page only, not site-wide', function () {
    $user = User::factory()->create();
    app()->instance('env', 'production');

    try {
        $checkoutCsp = $this->actingAs($user)->get(route('checkout'))
            ->headers->get('Content-Security-Policy');
        $homeCsp = $this->get('/about-us')->headers->get('Content-Security-Policy');
    } finally {
        app()->instance('env', 'testing');
    }

    // Individual SSLCommerz payment methods (bKash, etc.) get framed at
    // their own domain, which changes over time — the checkout page is the
    // only place this embed renders, so only it gets the wildcard.
    expect($checkoutCsp)->toContain("frame-src 'self' https:;");
    expect($homeCsp)->not->toContain("frame-src 'self' https:;");
    expect($homeCsp)->toContain('https://sandbox.sslcommerz.com');
});

it('allows the Inertia data-page script via a hash computed from the actual response body', function () {
    app()->instance('env', 'production');

    try {
        $response = $this->get('/about-us');
    } finally {
        app()->instance('env', 'testing');
    }

    $content = $response->getContent();
    preg_match('/<script data-page="[^"]*" type="application\/json">(.*?)<\/script>/s', $content, $matches);

    expect($matches)->toHaveCount(2);

    $expectedHash = "'sha256-".base64_encode(hash('sha256', $matches[1], true))."'";

    expect($response->headers->get('Content-Security-Policy'))->toContain($expectedHash);
});

it('allows every inline script in the response, not just the Inertia data-page payload', function () {
    app()->instance('env', 'production');

    try {
        $response = $this->get('/about-us');
    } finally {
        app()->instance('env', 'testing');
    }

    $content = $response->getContent();
    preg_match_all('/<script(?![^>]*\ssrc=)[^>]*>(.*?)<\/script>/s', $content, $matches);

    // At minimum: the Inertia data-page payload, the theme-detection IIFE,
    // and the Roboto Mono font-swap script in app.blade.php (Laravel Boost
    // may also inject its own dev-only browser-logger script, so this isn't
    // pinned to an exact count) — if this drops below 3, a real inline
    // script regressed to needing 'unsafe-inline' or got silently dropped.
    expect(count($matches[1]))->toBeGreaterThanOrEqual(3);

    $csp = $response->headers->get('Content-Security-Policy');

    foreach ($matches[1] as $scriptContent) {
        $expectedHash = "'sha256-".base64_encode(hash('sha256', $scriptContent, true))."'";

        expect($csp)->toContain($expectedHash);
    }
});
