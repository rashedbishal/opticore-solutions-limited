<?php

use App\Models\Admin;
use App\Support\AdminPermissions;
use App\Support\AdminSections;
use Inertia\Testing\AssertableInertia as Assert;

it('places every grantable permission key in exactly one section', function () {
    $placed = collect(AdminSections::all())
        ->flatMap(fn (array $section) => array_column($section['modules'], 'key'));

    foreach (AdminPermissions::keys() as $key) {
        expect($placed->filter(fn ($placed) => $placed === $key)->count())->toBe(1, "{$key} must be in exactly one section");
    }

    expect($placed->duplicates()->all())->toBe([]);
});

it('shows the mother admin a card for each of the eight groups on /admin', function () {
    $mother = Admin::factory()->create();

    $this->actingAs($mother, 'admin')
        ->get('/admin')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Home')
            ->where('sections', fn ($sections) => collect($sections)->pluck('key')->all() === ['overview', 'people-structure', 'production', 'governance', 'communication', 'website', 'operations-control', 'intelligence'])
        );
});

it('serves the existing dashboard from /admin/dashboard', function () {
    $mother = Admin::factory()->create();

    $this->actingAs($mother, 'admin')
        ->get('/admin/dashboard')
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page->component('Admin/Dashboard'));
});

it('shows a regular admin only the sections they hold a role for', function () {
    $admin = Admin::factory()->regular()->create(['section_roles' => ['production']]);

    // Overview (the dashboard) comes with any other section.
    $this->actingAs($admin, 'admin')
        ->get('/admin')
        ->assertInertia(fn (Assert $page) => $page
            ->has('sections', 2)
            ->where('sections.1.key', 'production')
        );

    $this->actingAs($admin, 'admin')->get('/admin/sections/production')->assertSuccessful();
    $this->actingAs($admin, 'admin')->get('/admin/sections/communication')->assertForbidden();
    $this->actingAs($admin, 'admin')->get('/admin/sections/nope')->assertNotFound();
});

it('lists only the modules the admin may use, with no placeholders left', function () {
    $admin = Admin::factory()->regular()->create([
        'section_roles' => ['production'],
        'module_permissions' => ['clients', 'orders'],
    ]);

    $this->actingAs($admin, 'admin')
        ->get('/admin/sections/production')
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Section')
            ->where('section.modules', fn ($modules) => collect($modules)->pluck('key')->all() === ['clients', 'orders'])
            ->has('section.planned', 0)
        );
});

it('keeps legacy admins working: modules they hold imply their section', function () {
    $admin = Admin::factory()->withPermissions(['transactions'])->create();

    expect($admin->canAccessSection('operations-control'))->toBeTrue()
        ->and($admin->canAccessSection('production'))->toBeFalse();
});

it('puts the dashboard in Overview and mother-only tools only for the mother admin', function () {
    $mother = Admin::factory()->create();
    $regular = Admin::factory()->regular()->create(['section_roles' => ['governance']]);

    $keys = fn (Admin $admin, string $section) => collect(collect(AdminSections::forAdmin($admin))->firstWhere('key', $section)['modules'])->pluck('key')->all();

    expect($keys($mother, 'overview'))->toContain('dashboard')
        ->and($keys($mother, 'governance'))->toContain('pulse', 'storage-cleanup')
        ->and($keys($regular, 'overview'))->toBe(['dashboard'])
        ->and($keys($regular, 'governance'))->toBe([]);
});

it('stores section roles and implies the role of every granted module when the mother admin creates an admin', function () {
    $mother = Admin::factory()->create();

    $this->actingAs($mother, 'admin')
        ->post(route('admin.users.store'), [
            'name' => 'New Super Admin',
            'email' => 'new-super@example.com',
            'password' => 'password123',
            'section_roles' => ['communication'],
            'permissions' => ['clients', 'tasks'],
        ])
        ->assertRedirect(route('admin.users.index'));

    $created = Admin::where('email', 'new-super@example.com')->firstOrFail();

    expect($created->section_roles)->toBe(['production', 'communication'])
        ->and($created->module_permissions)->toBe(['clients', 'tasks']);
});

it('rejects an unknown section role', function () {
    $mother = Admin::factory()->create();

    $this->actingAs($mother, 'admin')
        ->post(route('admin.users.store'), [
            'name' => 'X',
            'email' => 'x@example.com',
            'password' => 'password123',
            'section_roles' => ['not-a-section'],
        ])
        ->assertSessionHasErrors('section_roles.0');
});

it('logs a regular admin out when the mother admin changes their section roles', function () {
    $mother = Admin::factory()->create();
    $admin = Admin::factory()->regular()->create(['section_roles' => ['production']]);

    $before = $admin->securityStamp();
    $admin->update(['section_roles' => ['production', 'communication']]);

    expect($admin->securityStamp())->not->toBe($before);
});

it('sends a meal-management-only admin from /admin straight to their section', function () {
    $admin = Admin::factory()->withPermissions(['meal-management'])->create();

    $this->actingAs($admin, 'admin')
        ->get('/admin')
        ->assertRedirect(route('admin.meal-management.index'));
});

it('maps admin route names to the section whose sidebar is shown', function (?string $route, ?string $param, ?string $expected) {
    expect(AdminSections::sectionForRoute($route, $param))->toBe($expected);
})->with([
    'client module' => ['admin.orders.index', null, 'production'],
    'leads module' => ['admin.leads.index', null, 'communication'],
    'lead set-up pages' => ['admin.lead-settings.index', null, 'communication'],
    'operations module' => ['admin.tasks.index', null, 'production'],
    'meal module' => ['admin.meal-management.index', null, 'people-structure'],
    'dashboard' => ['admin.dashboard', null, 'overview'],
    'storage clean-up' => ['admin.storage-cleanup.index', null, 'governance'],
    'section page' => ['admin.sections.show', 'production', 'production'],
    'bad section param' => ['admin.sections.show', 'nope', null],
    'cards page' => ['admin.home', null, null],
    'non-admin route' => ['home', null, null],
    'no route' => [null, null, null],
]);

it('shares the active section so the sidebar shows one section only', function () {
    $mother = Admin::factory()->create();

    $this->actingAs($mother, 'admin')->get('/admin/orders')
        ->assertInertia(fn (Assert $page) => $page->where('activeSection', 'production'));

    $this->actingAs($mother, 'admin')->get('/admin/transactions')
        ->assertInertia(fn (Assert $page) => $page->where('activeSection', 'operations-control'));

    $this->actingAs($mother, 'admin')->get('/admin/dashboard')
        ->assertInertia(fn (Assert $page) => $page->where('activeSection', 'overview'));

    $this->actingAs($mother, 'admin')->get('/admin/sections/communication')
        ->assertInertia(fn (Assert $page) => $page->where('activeSection', 'communication'));

    $this->actingAs($mother, 'admin')->get('/admin')
        ->assertInertia(fn (Assert $page) => $page->where('activeSection', null));
});
