<?php

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Support\AdminPermissions;
use App\Support\AdminSections;
use App\Support\Permissions\PermissionCatalogue;

beforeEach(function () {
    $this->mother = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
});

it('makes one permission for every module and every scoped key, and one empty role per section', function () {
    PermissionCatalogue::ensure();

    $names = Permission::query()->where('guard_name', 'admin')->pluck('name')->all();

    expect($names)->toContain('blogs', 'payroll', 'leave.approve.team', 'leave.approve.all')
        ->and(Role::query()->where('guard_name', 'admin')->pluck('name')->all())->toContain(PermissionCatalogue::sectionRoleName('website'));
});

it('lets only the mother admin make, change and delete roles', function () {
    $fullAccess = Admin::factory()->fullAccess()->create();

    $this->actingAs($fullAccess, 'admin')->post(route('admin.roles.store'), ['name' => 'Editor', 'permissions' => ['blogs']])->assertForbidden();
    expect(Role::query()->where('name', 'Editor')->exists())->toBeFalse();

    $this->actingAs($this->mother, 'admin')->post(route('admin.roles.store'), ['name' => 'Editor', 'permissions' => ['blogs', 'faqs']])->assertRedirect();

    expect(Role::query()->where('name', 'Editor')->firstOrFail()->permissions->pluck('name')->sort()->values()->all())->toBe(['blogs', 'faqs']);
});

it('refuses a role name already in use, a section role name or an unknown permission', function () {
    Role::create(['name' => 'Editor', 'guard_name' => 'admin']);
    $post = fn (array $data) => $this->actingAs($this->mother, 'admin')->post(route('admin.roles.store'), $data);

    $post(['name' => 'Editor'])->assertSessionHasErrors('name');
    $post(['name' => PermissionCatalogue::sectionRoleName('website')])->assertSessionHasErrors('name');
    $post(['name' => 'Odd', 'permissions' => ['not-a-real-permission']])->assertSessionHasErrors('permissions.0');
});

it('gives everyone who holds a role its permissions at once, and takes them back when it changes', function () {
    $role = Role::create(['name' => 'Editor', 'guard_name' => 'admin']);
    $role->syncPermissions(['blogs']);
    $person = Admin::factory()->regular()->create();
    $person->assignRole($role);

    expect($person->fresh()->canAccess('blogs'))->toBeTrue()->and($person->fresh()->canAccess('faqs'))->toBeFalse();

    $this->actingAs($this->mother, 'admin')->put(route('admin.roles.update', $role->id), ['name' => 'Editor', 'permissions' => ['faqs'], 'reason' => 'The editors now look after the FAQs'])->assertRedirect();

    expect($person->fresh()->canAccess('blogs'))->toBeFalse()->and($person->fresh()->canAccess('faqs'))->toBeTrue();
});

it('lets the person keep their other roles when one is deleted', function () {
    $one = Role::create(['name' => 'One', 'guard_name' => 'admin']);
    $one->syncPermissions(['blogs']);
    $two = Role::create(['name' => 'Two', 'guard_name' => 'admin']);
    $two->syncPermissions(['faqs']);
    $person = Admin::factory()->regular()->create();
    $person->assignRole($one, $two);

    $this->actingAs($this->mother, 'admin')->delete(route('admin.roles.destroy', $one->id), ['reason' => 'No longer used'])->assertRedirect();

    expect($person->fresh()->canAccess('blogs'))->toBeFalse()->and($person->fresh()->canAccess('faqs'))->toBeTrue();
});

it('will not edit or delete a section role through the roles screen', function () {
    PermissionCatalogue::ensure();
    $section = Role::query()->where('name', PermissionCatalogue::sectionRoleName('website'))->firstOrFail();

    $this->actingAs($this->mother, 'admin')->put(route('admin.roles.update', $section->id), ['name' => 'Renamed'])->assertNotFound();
    $this->actingAs($this->mother, 'admin')->delete(route('admin.roles.destroy', $section->id))->assertNotFound();
});

it('changes a person\'s security stamp when a role or a permission is added, so they are signed in again', function () {
    $role = Role::create(['name' => 'Editor', 'guard_name' => 'admin']);
    $role->syncPermissions(['blogs']);
    $person = Admin::factory()->regular()->create();
    $before = $person->fresh()->securityStamp();

    $person->assignRole($role);
    $withRole = $person->fresh()->securityStamp();

    $person->givePermissionTo(Permission::findOrCreate('brands', 'admin'));

    expect($withRole)->not->toBe($before)->and($person->fresh()->securityStamp())->not->toBe($withRole);
});

it('has no way to take one permission from one person: access is a role plus extras', function () {
    $role = Role::create(['name' => 'Editor', 'guard_name' => 'admin']);
    $role->syncPermissions(['blogs', 'faqs']);
    $person = Admin::factory()->regular()->create();
    $person->assignRole($role);

    $person->revokePermissionTo('blogs'); // nothing direct to revoke

    expect($person->fresh()->canAccess('blogs'))->toBeTrue();
});

it('lets the mother admin and full-access admins through every section', function () {
    $fullAccess = Admin::factory()->fullAccess()->create();

    foreach (AdminSections::all() as $section) {
        expect($fullAccess->canAccessSection($section['key']))->toBeTrue();
    }
});

it('keeps the roles screen from non-mother admins even with the permission-looking key', function () {
    $other = Admin::factory()->withPermissions(['roles'])->create();

    $this->actingAs($other, 'admin')->get(route('admin.roles.index'))->assertForbidden();
});

it('lists the roles to the mother admin without the section roles', function () {
    Role::create(['name' => 'Editor', 'guard_name' => 'admin']);

    $this->actingAs($this->mother, 'admin')->get(route('admin.roles.index'))
        ->assertInertia(fn ($page) => $page->has('roles', 1)->where('roles.0.name', 'Editor'));
});

it('only offers permissions an admin may grant', function () {
    expect(AdminPermissions::grantableKeys())->toContain('blogs', 'leave.approve.team')->not->toContain('roles', 'storage-cleanup');
});
