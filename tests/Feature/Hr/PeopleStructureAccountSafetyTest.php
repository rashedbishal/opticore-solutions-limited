<?php

use App\Models\Admin;
use App\Models\Employee;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/*
 * Two things that must never happen: an employee's records going away because their sign-in account was deleted, and
 * unlimited guessing of a password on "End day".
 */

afterEach(fn () => Carbon::setTestNow());

it('refuses to delete the account of an employee, and keeps every record', function (bool $left) {
    [$account, $employee] = staffMember();
    $documents = DB::connection('admin')->table('employee_documents');
    insertRow('employee_documents', ['employee_id' => $employee->id, 'title' => 'Contract', 'file_path' => 'a/b.pdf', 'original_name' => 'b.pdf']);

    if ($left) {
        $employee->delete();
    }

    $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin')
        ->delete(route('admin.users.destroy', $account))
        ->assertRedirect()
        ->assertSessionHas('error');

    expect(Admin::query()->whereKey($account->id)->exists())->toBeTrue()
        ->and(Employee::withTrashed()->whereKey($employee->id)->exists())->toBeTrue()
        ->and($documents->where('employee_id', $employee->id)->count())->toBe(1);
})->with(['a current employee' => false, 'an archived record' => true]);

it('still deletes an account that has no employee record', function () {
    $account = Admin::factory()->regular()->create();

    $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin')
        ->delete(route('admin.users.destroy', $account))
        ->assertSessionHas('success');

    expect(Admin::query()->whereKey($account->id)->exists())->toBeFalse();
});

it('stops password guessing on End day for fifteen minutes after five wrong tries', function () {
    Carbon::setTestNow('2026-12-14 17:00');
    [$account] = staffMember(admin: ['password' => Hash::make('Right-pass-1')]);
    $this->actingAs($account, 'admin');
    $end = fn (string $password) => $this->from('/staff')->post(route('staff.attendance.end'), ['password' => $password]);

    foreach (range(1, 5) as $try) {
        $end("wrong-{$try}")->assertSessionHasErrors(['password' => 'That password is not right.']);
    }

    // Even the right one now waits, so a guess cannot be told apart from a miss.
    $end('Right-pass-1')->assertSessionHasErrors(['password' => 'Too many wrong passwords. Try again in 15 minute(s).']);
    $this->assertAuthenticatedAs($account, 'admin');

    Carbon::setTestNow(now()->addMinutes(16));
    $end('Right-pass-1')->assertSessionDoesntHaveErrors();
});
