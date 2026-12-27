<?php

use App\Models\Admin;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSetting;
use App\Models\CompanyHoliday;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\RemoteWorkDay;
use App\Support\Attendance\AttendanceRequests;
use App\Support\Leave\Leaves;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->hr = Admin::factory()->withPermissions(['attendance'])->create();
    [$this->account, $this->employee] = staffMember(employee: ['full_name' => 'Rina Akter', 'joined_on' => '2025-02-03']);
});

it('shows the day, who started, who is absent and the office rules', function () {
    AttendanceRecord::create(['employee_id' => $this->employee->id, 'work_date' => '2026-12-01', 'started_at' => '2026-12-01 03:10:00', 'start_source' => 'office', 'late_minutes' => 10, 'is_off_day' => false]);

    $this->actingAs($this->hr, 'admin')->get('/admin/attendance?date=2026-12-01')->assertOk()->assertInertia(fn ($page) => $page
        ->component('Admin/Attendance/Index')->where('date', '2026-12-01')->where('rows.0.name', 'Rina Akter')->where('rows.0.late_minutes', 10)->where('rows.0.started', '09:10'));
});

it('counts break minutes for every person on the day', function () {
    $record = AttendanceRecord::create(['employee_id' => $this->employee->id, 'work_date' => '2026-12-01', 'started_at' => '2026-12-01 03:00:00', 'start_source' => 'office', 'late_minutes' => 0, 'is_off_day' => false]);
    DB::connection('admin')->table('attendance_breaks')->insert(['attendance_record_id' => $record->id, 'started_at' => '2026-12-01 06:00:00', 'ended_at' => '2026-12-01 06:30:00']);

    $this->actingAs($this->hr, 'admin')->get('/admin/attendance?date=2026-12-01')->assertInertia(fn ($page) => $page->where('rows.0.break_minutes', 30));
});

it('keeps people without the attendance permission out', function () {
    $other = Admin::factory()->withPermissions(['employees'])->create();

    foreach (['/admin/attendance', '/admin/attendance/holidays', '/admin/attendance/leave'] as $url) {
        $this->actingAs($other, 'admin')->get($url)->assertForbidden();
    }
});

it('saves the attendance rules and keeps the seasonal hours apart', function () {
    $rules = ['office_start' => '09:30', 'office_end' => '18:30', 'grace_minutes' => 15, 'break_minutes' => 45, 'lates_per_deducted_day' => 4, 'half_day_after' => '12:00', 'weekly_off_days' => [5, 6]];

    $this->actingAs($this->hr, 'admin')->put('/admin/attendance/settings', $rules)->assertRedirect();
    expect(AttendanceSetting::current()->office_start)->toBe('09:30')->and(AttendanceSetting::current()->weekly_off_days)->toBe([5, 6])->and(AttendanceSetting::current()->grace_minutes)->toBe(15);

    $this->actingAs($this->hr, 'admin')->put('/admin/attendance/settings', ['office_end' => '08:00'] + $rules)->assertSessionHasErrors('office_end');
});

it('adds and removes seasonal office hours', function () {
    $this->actingAs($this->hr, 'admin')->post('/admin/attendance/seasons', ['name' => 'Ramadan', 'from_date' => '2026-03-01', 'to_date' => '2026-03-30', 'office_start' => '09:00', 'office_end' => '15:00'])->assertSessionHasNoErrors();
    $season = DB::connection('admin')->table('attendance_seasons')->where('name', 'Ramadan')->first();

    expect(AttendanceSetting::current()->hoursOn('2026-03-10'))->toBe(['start' => '09:00', 'end' => '15:00']);

    $this->actingAs($this->hr, 'admin')->delete("/admin/attendance/seasons/{$season->id}")->assertRedirect();
    expect(DB::connection('admin')->table('attendance_seasons')->where('name', 'Ramadan')->exists())->toBeFalse();
});

it('approves a remote day and takes it back', function () {
    $payload = ['employee_id' => $this->employee->id, 'work_date' => '2026-12-10'];

    $this->actingAs($this->hr, 'admin')->post('/admin/attendance/remote-days', $payload)->assertRedirect();
    expect(RemoteWorkDay::count())->toBe(1);

    $this->actingAs($this->hr, 'admin')->post('/admin/attendance/remote-days', $payload)->assertRedirect();
    expect(RemoteWorkDay::count())->toBe(0);
});

it('does not approve a remote day for someone who has left, or with a loose date', function () {
    [, $gone] = staffMember(employee: ['status' => 'former']);

    $this->actingAs($this->hr, 'admin')->post('/admin/attendance/remote-days', ['employee_id' => $gone->id, 'work_date' => '2026-12-10'])->assertSessionHasErrors('employee_id');
    $this->actingAs($this->hr, 'admin')->post('/admin/attendance/remote-days', ['employee_id' => $this->employee->id, 'work_date' => '10/12/2026'])->assertSessionHasErrors('work_date');
});

it('lets HR decide a correction that is waiting for them', function () {
    $day = now('Asia/Dhaka')->subDays(2)->toDateString();
    [$leaderAccount, $leader] = staffMember();
    DB::connection('admin')->table('departments')->where('id', $this->employee->department_id)->update(['team_leader_employee_id' => $leader->id]);
    $request = app(AttendanceRequests::class)->submit($this->employee->fresh(), 'correction', $day, '09:00', '17:30', 'Forgot to sign in');
    $hr = $this->hr;

    app(AttendanceRequests::class)->decide($request->fresh(), true, null, $leaderAccount);
    $this->actingAs($hr, 'admin')->post("/admin/attendance/requests/{$request->id}/decision", ['approve' => true])->assertRedirect();

    expect($request->fresh()->status)->toBe('approved')->and(AttendanceRecord::where('employee_id', $this->employee->id)->where('work_date', $day)->exists())->toBeTrue();
});

it('shows the holiday calendar and adds, refuses a duplicate of, and removes a holiday', function () {
    $this->actingAs($this->hr, 'admin')->get('/admin/attendance/holidays?year=2026')->assertOk();

    $this->actingAs($this->hr, 'admin')->post('/admin/attendance/holidays', ['holiday_on' => '2026-12-16', 'name' => 'Victory Day'])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post('/admin/attendance/holidays', ['holiday_on' => '2026-12-16', 'name' => 'Again'])->assertSessionHasErrors('holiday_on');
    $this->actingAs($this->hr, 'admin')->get('/admin/attendance/holidays?year=2026')->assertInertia(fn ($page) => $page->where('holidays.0.name', 'Victory Day'));
    $this->actingAs($this->hr, 'admin')->get('/admin/attendance/holidays?year=2025')->assertInertia(fn ($page) => $page->has('holidays', 0));

    $this->actingAs($this->hr, 'admin')->delete('/admin/attendance/holidays/'.CompanyHoliday::firstOrFail()->id)->assertRedirect();
    expect(CompanyHoliday::count())->toBe(0);
});

it('keeps leave types: add, hide, show again, delete only when unused', function () {
    $this->actingAs($this->hr, 'admin')->get('/admin/attendance/leave')->assertOk();
    $this->actingAs($this->hr, 'admin')->post('/admin/attendance/leave/types', ['name' => 'Study leave'])->assertRedirect();
    $type = LeaveType::where('name', 'Study leave')->firstOrFail();

    $this->actingAs($this->hr, 'admin')->put("/admin/attendance/leave/types/{$type->id}", ['is_active' => false])->assertRedirect();
    expect($type->fresh()->is_active)->toBeFalse();
    $this->actingAs($this->hr, 'admin')->put("/admin/attendance/leave/types/{$type->id}", ['is_active' => true])->assertRedirect();

    insertRow('leave_requests', ['employee_id' => $this->employee->id, 'leave_type_id' => $type->id, 'from_date' => '2026-12-07', 'to_date' => '2026-12-07', 'days' => '1', 'status' => 'approved']);
    $this->actingAs($this->hr, 'admin')->delete("/admin/attendance/leave/types/{$type->id}")->assertSessionHas('error');
    expect(LeaveType::whereKey($type->id)->exists())->toBeTrue();

    $unused = LeaveType::create(['name' => 'Unused']);
    $this->actingAs($this->hr, 'admin')->delete("/admin/attendance/leave/types/{$unused->id}")->assertSessionHas('success');
    expect(LeaveType::whereKey($unused->id)->exists())->toBeFalse();
});

it('sets a yearly allowance per employment type and refuses a silly one', function () {
    $type = LeaveType::create(['name' => 'Casual']);
    $payload = ['employment_type_id' => $this->employee->employment_type_id, 'leave_type_id' => $type->id, 'days' => 12];

    $this->actingAs($this->hr, 'admin')->put('/admin/attendance/leave/entitlements', $payload)->assertRedirect();
    $this->actingAs($this->hr, 'admin')->put('/admin/attendance/leave/entitlements', ['days' => 12] + $payload)->assertRedirect();
    $this->actingAs($this->hr, 'admin')->put('/admin/attendance/leave/entitlements', ['days' => 400] + $payload)->assertSessionHasErrors('days');

    expect(app(Leaves::class)->entitled($this->employee, $type->id))->toBe('12.0');
});

it('sets the smallest leave unit and the hour step', function () {
    $this->actingAs($this->hr, 'admin')->put('/admin/attendance/leave/unit', ['leave_min_unit' => '0.5', 'leave_hour_step' => '1', 'leave_hours_per_day' => 8])->assertRedirect();

    expect((float) AttendanceSetting::current()->leave_min_unit)->toBe(0.5);
    $this->actingAs($this->hr, 'admin')->put('/admin/attendance/leave/unit', ['leave_min_unit' => '0.3'])->assertSessionHasErrors('leave_min_unit');
});

it('lists the leave requests and lets HR agree to cancel approved leave', function () {
    $type = LeaveType::create(['name' => 'Casual']);
    DB::connection('admin')->table('leave_entitlements')->insert(['employment_type_id' => $this->employee->employment_type_id, 'leave_type_id' => $type->id, 'days' => 10, 'created_at' => now(), 'updated_at' => now()]);
    $day = Carbon::parse(now()->addDays(14)->toDateString());

    while (in_array($day->dayOfWeek, [0, 5, 6], true)) {
        $day = $day->copy()->addDay();
    }

    $leave = app(Leaves::class)->request($this->employee->fresh(), $type->id, $day->copy(), $day->copy(), false, 'Family');
    $boss = Admin::factory()->create(['full_access' => true, 'is_super_admin' => false]);
    app(Leaves::class)->decide($leave->fresh(), true, null, $boss);
    app(Leaves::class)->cancel($leave->fresh(), $this->employee->fresh());

    $this->actingAs($this->hr, 'admin')->get('/admin/attendance/leave')->assertOk()->assertInertia(fn ($page) => $page->where('requests.0.status', 'cancel_requested')->where('requests.0.can_decide', true));
    $this->actingAs($this->hr, 'admin')->post("/admin/attendance/leave/{$leave->id}/decision", ['approve' => true])->assertRedirect();

    expect(LeaveRequest::find($leave->id)->status)->toBe('cancelled');
});

it('edits a coming holiday: name, date and kind', function () {
    $holiday = CompanyHoliday::create(['holiday_on' => now('Asia/Dhaka')->addDays(20)->toDateString(), 'name' => 'Old name', 'is_optional' => false]);
    $newDate = now('Asia/Dhaka')->addDays(25)->toDateString();

    $this->actingAs($this->hr, 'admin')->put("/admin/attendance/holidays/{$holiday->id}", ['holiday_on' => $newDate, 'name' => 'New name', 'is_optional' => true])->assertSessionHasNoErrors();

    expect($holiday->fresh()->name)->toBe('New name')->and($holiday->fresh()->holiday_on->toDateString())->toBe($newDate)->and($holiday->fresh()->is_optional)->toBeTrue();
});

it('refuses a holiday date already used by another, and a loose date', function () {
    $taken = CompanyHoliday::create(['holiday_on' => now('Asia/Dhaka')->addDays(30)->toDateString(), 'name' => 'Taken']);
    $mine = CompanyHoliday::create(['holiday_on' => now('Asia/Dhaka')->addDays(31)->toDateString(), 'name' => 'Mine']);

    $this->actingAs($this->hr, 'admin')->put("/admin/attendance/holidays/{$mine->id}", ['holiday_on' => $taken->holiday_on->toDateString(), 'name' => 'Mine'])->assertSessionHasErrors('holiday_on');
    $this->actingAs($this->hr, 'admin')->put("/admin/attendance/holidays/{$mine->id}", ['holiday_on' => '31/12/2030', 'name' => 'Mine'])->assertSessionHasErrors('holiday_on');
    $this->actingAs($this->hr, 'admin')->put("/admin/attendance/holidays/{$mine->id}", ['holiday_on' => $mine->holiday_on->toDateString(), 'name' => 'Mine again'])->assertSessionHasNoErrors();
});

it('lets only the name of a holiday that has passed be corrected', function () {
    $past = CompanyHoliday::create(['holiday_on' => now('Asia/Dhaka')->subDays(10)->toDateString(), 'name' => 'Victory Day', 'is_optional' => false]);

    $this->actingAs($this->hr, 'admin')->put("/admin/attendance/holidays/{$past->id}", ['holiday_on' => now('Asia/Dhaka')->addDays(5)->toDateString(), 'name' => 'Victory Day'])->assertSessionHasErrors('holiday_on');
    $this->actingAs($this->hr, 'admin')->put("/admin/attendance/holidays/{$past->id}", ['holiday_on' => $past->holiday_on->toDateString(), 'name' => 'Victory Day', 'is_optional' => true])->assertSessionHasErrors('holiday_on');
    $this->actingAs($this->hr, 'admin')->put("/admin/attendance/holidays/{$past->id}", ['holiday_on' => $past->holiday_on->toDateString(), 'name' => 'Victory Day (16 December)'])->assertSessionHasNoErrors();

    expect($past->fresh()->name)->toBe('Victory Day (16 December)')->and($past->fresh()->holiday_on->toDateString())->toBe($past->holiday_on->toDateString());
});
