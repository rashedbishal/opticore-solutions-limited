<?php

use App\Models\Admin;
use Illuminate\Support\Facades\DB;

it('mirrors module_permissions into the legacy permissions column so a rollback stays correct', function () {
    $admin = Admin::factory()->regular()->create(['module_permissions' => ['blogs', 'faqs']]);

    $legacy = DB::connection('admin')->table('admins')->where('id', $admin->id)->value('permissions');

    expect(json_decode($legacy, true))->toBe(['blogs', 'faqs']);

    $admin->update(['module_permissions' => ['brands']]);

    $legacy = DB::connection('admin')->table('admins')->where('id', $admin->id)->value('permissions');

    expect(json_decode($legacy, true))->toBe(['brands']);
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
