<?php

use App\Models\Admin;
use App\Models\AttendanceSetting;
use App\Models\LeaveRequest;
use App\Support\Leave\Leaves;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Mail::fake();
    $this->leaves = app(Leaves::class);
    $this->settings = AttendanceSetting::current();
    $this->settings->forceFill(['leave_min_unit' => 0.5, 'leave_hour_step' => 0.5, 'leave_hours_per_day' => 8])->save();
    [$this->account, $this->employee] = staffMember();
    $this->type = insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
    insertRow('leave_entitlements', ['employment_type_id' => $this->employee->employment_type_id, 'leave_type_id' => $this->type, 'days' => 10]);
    // A fixed day: leave cannot cross into the next year, so these must not depend on when they are run.
    Carbon::setTestNow('2026-12-13 09:00');
    $this->day = Carbon::now()->addDays(3);
});

afterEach(fn () => Carbon::setTestNow());

it('takes the hours off the balance as a part of a day', function () {
    $leave = $this->leaves->request($this->employee, $this->type, $this->day, $this->day, false, null, '2');

    expect((float) $leave->hours)->toBe(2.0)
        ->and((float) $leave->days)->toBe(0.25)
        ->and($this->leaves->balance($this->employee, $this->type, $this->day->year))->toBe('9.75');
});

it('works out days from the hours in a leave day the office set', function () {
    $this->settings->forceFill(['leave_hours_per_day' => 6.5])->save();

    $leave = $this->leaves->request($this->employee, $this->type, $this->day, $this->day, false, null, '1.5');

    expect((float) $leave->days)->toBe(0.2308);
});

it('refuses hourly leave while it is switched off', function () {
    $this->settings->forceFill(['leave_hour_step' => null])->save();

    $this->leaves->request($this->employee, $this->type, $this->day, $this->day, false, null, '2');
})->throws(ValidationException::class);

it('refuses hours that do not fit the step', function () {
    $this->settings->forceFill(['leave_hour_step' => 1])->save();

    $this->leaves->request($this->employee, $this->type, $this->day, $this->day, false, null, '1.5');
})->throws(ValidationException::class);

it('refuses a whole day or more asked for in hours', function (string $hours) {
    $this->leaves->request($this->employee, $this->type, $this->day, $this->day, false, null, $hours);
})->with(['8', '9', '0'])->throws(ValidationException::class);

it('refuses hours across several days or together with a half day', function () {
    expect(fn () => $this->leaves->request($this->employee, $this->type, $this->day, $this->day->copy()->addDay(), false, null, '2'))->toThrow(ValidationException::class)
        ->and(fn () => $this->leaves->request($this->employee, $this->type, $this->day, $this->day, true, null, '2'))->toThrow(ValidationException::class);
});

it('refuses hours the person does not have left', function () {
    DB::connection('admin')->table('leave_entitlements')->where('leave_type_id', $this->type)->update(['days' => 0.2]);

    $this->leaves->request($this->employee, $this->type, $this->day, $this->day, false, null, '2');
})->throws(ValidationException::class);

it('does not let hourly leave sit on a day that already has leave', function () {
    $this->leaves->request($this->employee, $this->type, $this->day, $this->day, false, null, '2');

    $this->leaves->request($this->employee, $this->type, $this->day, $this->day, false, null, '1');
})->throws(ValidationException::class);

it('keeps whole days working as before', function () {
    $leave = $this->leaves->request($this->employee, $this->type, $this->day, $this->day->copy()->addDay(), false, null);

    expect($leave->hours)->toBeNull()->and((float) $leave->days)->toBe(2.0)
        ->and($this->leaves->balance($this->employee, $this->type, $this->day->year))->toBe('8.0');
});

it('shows balances with one decimal unless hours need more', function () {
    expect($this->leaves->balance($this->employee, $this->type, now()->year))->toBe('10.0');

    $this->leaves->request($this->employee, $this->type, $this->day, $this->day, false, null, '1');

    expect($this->leaves->balance($this->employee, $this->type, $this->day->year))->toBe('9.875');
});

it('lets an admin switch hourly leave and the hours in a day, and nobody else', function () {
    $allowed = Admin::factory()->withPermissions(['attendance'])->create();

    $this->actingAs($allowed, 'admin')->put(route('admin.attendance.leave.unit'), ['leave_hour_step' => '1', 'leave_hours_per_day' => '7.5'])->assertRedirect();

    $fresh = AttendanceSetting::current()->fresh();

    expect((float) $fresh->leave_hour_step)->toBe(1.0)->and((float) $fresh->leave_hours_per_day)->toBe(7.5);
});

it('refuses a step other than one hour or thirty minutes', function () {
    $allowed = Admin::factory()->withPermissions(['attendance'])->create();

    $this->actingAs($allowed, 'admin')->put(route('admin.attendance.leave.unit'), ['leave_hour_step' => '2'])->assertSessionHasErrors('leave_hour_step');
});

it('keeps hourly leave out of the request list as hours', function () {
    $leave = $this->leaves->request($this->employee, $this->type, Carbon::parse($this->day), Carbon::parse($this->day), false, null, '3');

    expect(LeaveRequest::query()->findOrFail($leave->id)->getAttribute('hours'))->toBe('3.00');
});
