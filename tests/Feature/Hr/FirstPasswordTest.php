<?php

use App\Models\Admin;
use Illuminate\Support\Facades\Hash;

function hiredThroughHr($test): array
{
    $hr = Admin::factory()->withPermissions(['employees', 'employees.accounts', 'employees.discipline'])->create();
    [, $template] = staffMember();
    $test->actingAs($hr, 'admin')->post('/admin/employees', [
        'employee_code' => 'E-FIRST-1', 'full_name' => 'First Timer', 'email' => 'first.timer@example.com', 'password' => 'Str0ng!Passw0rd#1',
        'department_id' => $template->department_id, 'designation_id' => $template->designation_id, 'employment_type_id' => $template->employment_type_id, 'joined_on' => '2026-01-01',
    ])->assertSessionHasNoErrors();

    return [Admin::where('email', 'first.timer@example.com')->firstOrFail(), $hr];
}

it('marks an account made by HR as needing its owner\'s own password', function () {
    [$account] = hiredThroughHr($this);

    expect($account->must_change_password)->toBeTrue();
});

it('does not mark an ordinary account', function () {
    [$account] = staffMember();

    expect($account->fresh()->must_change_password)->toBeFalse();
});

it('sends the new employee to choose a password before anything else', function () {
    [$account] = hiredThroughHr($this);

    $this->actingAs($account, 'admin')->get('/staff')->assertRedirect(route('staff.password.expired'));
    $this->actingAs($account, 'admin')->get('/staff/attendance')->assertRedirect(route('staff.password.expired'));
    $this->actingAs($account, 'admin')->get(route('staff.password.expired'))->assertOk()->assertInertia(fn ($page) => $page->component('Staff/PasswordExpired')->where('first', true));
});

it('lets them in once they have set their own password, and refuses the old one as the new one', function () {
    [$account] = hiredThroughHr($this);

    $this->actingAs($account, 'admin')->post(route('staff.password.renew'), ['current_password' => 'Str0ng!Passw0rd#1', 'password' => 'Str0ng!Passw0rd#1', 'password_confirmation' => 'Str0ng!Passw0rd#1'])->assertSessionHasErrors('password');
    $this->actingAs($account, 'admin')->post(route('staff.password.renew'), ['current_password' => 'wrong', 'password' => 'My0wn!Passw0rd#2', 'password_confirmation' => 'My0wn!Passw0rd#2'])->assertSessionHasErrors('current_password');
    expect($account->fresh()->must_change_password)->toBeTrue();

    $this->actingAs($account, 'admin')->post(route('staff.password.renew'), ['current_password' => 'Str0ng!Passw0rd#1', 'password' => 'My0wn!Passw0rd#2', 'password_confirmation' => 'My0wn!Passw0rd#2'])->assertRedirect();

    expect($account->fresh()->must_change_password)->toBeFalse()->and(Hash::check('My0wn!Passw0rd#2', $account->fresh()->password))->toBeTrue();
    $this->actingAs($account->fresh(), 'admin')->get('/staff')->assertOk();
});
