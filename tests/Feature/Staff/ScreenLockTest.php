<?php

use App\Models\Admin;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->person = Admin::factory()->fullAccess()->create(['screen_pin' => Hash::make('4321'), 'screen_lock_minutes' => 5]);
});

it('locks the screen in the background and keeps the session locked on the server', function () {
    $this->actingAs($this->person, 'admin')
        ->postJson('/screen/lock')
        ->assertOk()
        ->assertJson(['locked' => true]);

    expect(session('screen_locked'))->toBe($this->person->getKey());

    // A page view is still served (the lock card sits over it); anything else is sent to the lock.
    $this->actingAs($this->person, 'admin')
        ->get('/admin/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('screenLocked', true));
    $this->actingAs($this->person, 'admin')->post('/admin/announcements', [])->assertRedirect('/screen/locked');
});

it('refuses exports, downloads and data requests while locked', function () {
    $this->actingAs($this->person, 'admin')->postJson('/screen/lock')->assertOk();

    $this->actingAs($this->person, 'admin')->get(route('admin.configuration.backup'))->assertRedirect('/screen/locked');
    $this->actingAs($this->person, 'admin')->getJson('/admin/api/customer-conversations')->assertRedirect('/screen/locked');
});

it('does not lock a person who has not chosen a PIN', function () {
    $plain = Admin::factory()->fullAccess()->create();

    $this->actingAs($plain, 'admin')
        ->postJson('/screen/lock')
        ->assertOk()
        ->assertJson(['locked' => false]);

    expect(session('screen_locked'))->toBeNull();
});

it('refuses a wrong PIN and opens again with the right one, without leaving the page', function () {
    $this->actingAs($this->person, 'admin')->postJson('/screen/lock')->assertOk();

    $this->actingAs($this->person, 'admin')
        ->postJson('/screen/unlock', ['secret' => '0000'])
        ->assertStatus(422)
        ->assertJsonValidationErrors('secret');

    $this->actingAs($this->person, 'admin')
        ->postJson('/screen/unlock', ['secret' => '4321'])
        ->assertOk()
        ->assertJson(['unlocked' => true]);

    expect(session('screen_locked'))->toBeNull();
    $this->actingAs($this->person, 'admin')->get('/admin/dashboard')->assertOk();
});

it('signs the person out after five wrong PINs', function () {
    $this->actingAs($this->person, 'admin')->postJson('/screen/lock')->assertOk();

    foreach (range(1, 4) as $_) {
        $this->actingAs($this->person, 'admin')->postJson('/screen/unlock', ['secret' => '0000'])->assertStatus(422);
    }

    $this->actingAs($this->person, 'admin')
        ->postJson('/screen/unlock', ['secret' => '0000'])
        ->assertStatus(401)
        ->assertJsonStructure(['redirect', 'message']);

    $this->assertGuest('admin');
});

it('shows the lock inside the CMS frame when the page is reloaded while locked', function () {
    $this->actingAs($this->person, 'admin')->postJson('/screen/lock')->assertOk();

    $this->actingAs($this->person, 'admin')
        ->get('/screen/locked')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('Security/Unlock')->where('mode', 'pin'));
});
