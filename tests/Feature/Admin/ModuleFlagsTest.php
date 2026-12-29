<?php

use App\Models\Admin;
use App\Support\ModuleFlags;
use Illuminate\Cache\Events\CacheHit;
use Illuminate\Cache\Events\CacheMissed;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;

it('reads the module switches from the cache once for a whole admin page', function () {
    $admin = Admin::factory()->create(['is_super_admin' => true]);
    Cache::forever('module_flags_off', []);
    $reads = 0;
    Event::listen([CacheHit::class, CacheMissed::class], function (CacheHit|CacheMissed $event) use (&$reads): void {
        $reads += $event->key === 'module_flags_off' ? 1 : 0;
    });

    $this->actingAs($admin, 'admin')->get('/admin/sections/people-structure')->assertOk();

    expect($reads)->toBe(1);
});

it('sees a switch straight away, even after it was already read', function () {
    expect(ModuleFlags::off('payroll'))->toBeFalse();

    ModuleFlags::set('payroll', false);
    expect(ModuleFlags::off('payroll'))->toBeTrue();

    ModuleFlags::set('payroll', true);
    expect(ModuleFlags::off('payroll'))->toBeFalse();
});

it('never switches the emergency controls off, even from a switch saved earlier', function () {
    ModuleFlags::set('emergency', false);
    expect(ModuleFlags::off('emergency'))->toBeFalse();

    DB::table('module_flags')->insert(['module' => 'emergency', 'enabled' => false, 'created_at' => now(), 'updated_at' => now()]);
    Cache::forget('module_flags_off');
    Cache::memo()->forget('module_flags_off');

    expect(ModuleFlags::off('emergency'))->toBeFalse();

    $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin')->get('/admin/emergency')->assertOk();
});
