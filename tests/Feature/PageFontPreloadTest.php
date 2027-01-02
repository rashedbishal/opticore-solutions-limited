<?php

use App\Models\Admin;

/**
 * The website's own pages are set entirely in SF Pro (checked with the browser's font report on every one of them), so
 * they must not be made to download Inter (about 340 KB), Metropolis or the Google font for nothing on a first visit.
 * The pages that do use those fonts (sign-in, the client portal, the CMS) still get them.
 */
it('does not fetch Inter, Metropolis or Google Fonts for the website pages', function (string $url) {
    $html = $this->get($url)->assertOk()->getContent();

    expect($html)->not->toContain('Inter-VariableFont')
        ->not->toContain('Metropolis-')
        ->not->toContain('fonts.googleapis.com')
        ->not->toContain('fonts.gstatic.com')
        // the face of the website is still fetched at once
        ->toContain('/fonts/sf-pro/regular.latin.woff2');
})->with(['/services', '/about-us', '/contact', '/faq', '/career', '/privacy-policy', '/terms-conditions', '/blogs']);

it('still preloads those fonts where they are used', function () {
    $html = $this->get('/login')->assertOk()->getContent();

    expect($html)->toContain('Inter-VariableFont')->toContain('Metropolis-ExtraBold');
});

it('preloads the full SF Pro, not the Latin cut, where the sign-in and the portals use it', function () {
    $html = $this->get('/login')->assertOk()->getContent();

    expect($html)->toContain('/fonts/sf-pro/regular.woff2')->not->toContain('regular.latin.woff2');
});

it('still preloads them in the CMS', function () {
    $html = $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin')
        ->get('/admin/dashboard')->assertOk()->getContent();

    expect($html)->toContain('Inter-VariableFont');
});

it('hides the browser scrollbar from the first paint on the services pages only', function () {
    $services = $this->get('/services')->assertOk()->getContent();
    $about = $this->get('/about-us')->assertOk()->getContent();

    expect($services)->toMatch('/<html[^>]*class="[^"]*no-native-bar/')
        ->and($about)->not->toContain('no-native-bar');
});
