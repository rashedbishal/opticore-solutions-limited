<?php

use App\Models\Admin;
use Inertia\Testing\AssertableInertia as Assert;

it('renders the design lab index without a demo selected', function () {
    $this->get(route('design-lab'))
        ->assertSuccessful()
        ->assertHeader('X-Robots-Tag', 'noindex, nofollow')
        ->assertInertia(fn (Assert $page) => $page
            ->component('DesignLab/Index')
            ->where('demo', null)
        );
});

it('passes the requested demo slug to the page', function () {
    $this->get(route('design-lab', 'liquid-glass'))
        ->assertSuccessful()
        ->assertHeader('X-Robots-Tag', 'noindex, nofollow')
        ->assertInertia(fn (Assert $page) => $page
            ->component('DesignLab/Index')
            ->where('demo', 'liquid-glass')
        );
});

it('rejects demo slugs outside the allowed pattern', function () {
    $this->get('/design-lab/Not_A_Slug')->assertNotFound();
});

it('is reachable by logged-in admins instead of redirecting them to the panel', function () {
    $this->actingAs(Admin::factory()->create(), 'admin')
        ->get(route('design-lab'))
        ->assertSuccessful();
});

it('is not listed in the sitemap', function () {
    $this->get(route('sitemap'))
        ->assertSuccessful()
        ->assertDontSee('design-lab');
});
