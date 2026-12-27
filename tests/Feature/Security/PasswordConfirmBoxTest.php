<?php

use App\Models\Admin;
use Illuminate\Support\Facades\Hash;

beforeEach(function () {
    config(['security.confirm_sensitive' => true]);
    $this->hr = Admin::factory()->withPermissions(['payroll'])->create(['password' => Hash::make('Correct!Passw0rd#1')]);
    [, $this->employee] = staffMember();
    $this->salary = ['gross' => 30000, 'effective_from' => '2026-01-01', 'pay_method' => 'bank'];
});

it('answers a sensitive change from a CMS screen with 423, so the box can open without a page change', function () {
    $this->actingAs($this->hr, 'admin')->withHeader('X-Inertia', 'true')->post("/admin/payroll/salaries/{$this->employee->id}", $this->salary)
        ->assertStatus(423)->assertJson(['password_confirmation_required' => true]);

    expect(DB::connection('admin')->table('salaries')->count())->toBe(0);
});

it('still sends an ordinary request to the confirm page', function () {
    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/salaries/{$this->employee->id}", $this->salary)->assertRedirect('/screen/confirm-password');
});

it('confirms the password as JSON and then lets the same change through', function () {
    $this->actingAs($this->hr, 'admin')->postJson('/screen/confirm-password', ['secret' => 'Correct!Passw0rd#1'])->assertOk()->assertJson(['confirmed' => true]);

    $this->actingAs($this->hr, 'admin')->withHeader('X-Inertia', 'true')->post("/admin/payroll/salaries/{$this->employee->id}", $this->salary)->assertRedirect();

    expect(DB::connection('admin')->table('salaries')->count())->toBe(1);
});

it('refuses a wrong password as JSON and keeps asking', function () {
    $this->actingAs($this->hr, 'admin')->postJson('/screen/confirm-password', ['secret' => 'wrong'])->assertStatus(422)->assertJsonValidationErrors('secret');

    $this->actingAs($this->hr, 'admin')->withHeader('X-Inertia', 'true')->post("/admin/payroll/salaries/{$this->employee->id}", $this->salary)->assertStatus(423);
});

it('asks only for the routes that are listed as sensitive', function () {
    $this->actingAs($this->hr, 'admin')->withHeader('X-Inertia', 'true')->post('/admin/payroll/items', ['employee_id' => $this->employee->id, 'name' => 'Phone', 'kind' => 'allowance', 'amount' => 100])
        ->assertStatus(423);

    config(['security.sensitive_routes' => []]);
    $this->actingAs($this->hr, 'admin')->withHeader('X-Inertia', 'true')->post('/admin/payroll/items', ['employee_id' => $this->employee->id, 'name' => 'Phone', 'kind' => 'allowance', 'amount' => 100])->assertRedirect();
});
