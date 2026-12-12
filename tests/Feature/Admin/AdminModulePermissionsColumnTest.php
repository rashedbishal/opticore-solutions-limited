<?php

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;

it('keeps a person\'s permissions in the roles package, not in a column', function () {
    $admin = Admin::factory()->regular()->create(['module_permissions' => ['blogs', 'faqs']]);

    expect($admin->fresh()->getDirectPermissions()->pluck('name')->sort()->values()->all())->toBe(['blogs', 'faqs']);

    $admin->update(['module_permissions' => ['brands']]);

    expect($admin->fresh()->getDirectPermissions()->pluck('name')->all())->toBe(['brands']);
});

it('gives a person what their role holds, plus any extra permissions', function () {
    $role = Role::create(['name' => 'Content editor', 'guard_name' => 'admin']);
    $role->syncPermissions(['blogs', 'faqs']);

    $admin = Admin::factory()->regular()->create();
    $admin->assignRole($role);
    $admin->givePermissionTo(Permission::findOrCreate('brands', 'admin'));
    $admin = $admin->fresh();

    expect($admin->canAccess('blogs'))->toBeTrue()
        ->and($admin->canAccess('brands'))->toBeTrue()
        ->and($admin->canAccess('payroll'))->toBeFalse();
});

it('reads how far a scoped permission reaches from its name', function () {
    $team = Admin::factory()->withPermissions(['leave.approve.team'])->create();
    $all = Admin::factory()->withPermissions(['leave.approve.all'])->create();
    $none = Admin::factory()->regular()->create();

    expect($team->scopeFor('leave.approve'))->toBe('team')
        ->and($all->scopeFor('leave.approve'))->toBe('all')
        ->and($none->scopeFor('leave.approve'))->toBeNull();
});

it('still serialises the keys under permissions for the frontend', function () {
    $admin = Admin::factory()->regular()->create(['module_permissions' => ['blogs']]);

    $array = $admin->fresh()->toArray();

    expect($array['permissions'])->toBe(['blogs'])
        ->and($array)->not->toHaveKey('module_permissions');
});

it('checks access through module_permissions', function () {
    $admin = Admin::factory()->regular()->create(['module_permissions' => ['blogs']]);

    expect($admin->canAccess('blogs'))->toBeTrue()
        ->and($admin->canAccess('faqs'))->toBeFalse();
});
