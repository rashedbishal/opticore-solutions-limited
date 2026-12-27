<?php

use App\Models\Admin;
use App\Models\AttendanceSetting;
use App\Models\LeaveRequest;
use App\Models\StaffNotice;
use App\Support\Leave\Leaves;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    // A fixed "today" in mid-year, so a test never crosses into the next leave year.
    Carbon::setTestNow(Carbon::parse('2026-06-01 10:00'));
    Mail::fake();
    $this->leaves = app(Leaves::class);
    AttendanceSetting::current()->forceFill(['leave_min_unit' => 0.5, 'leave_hour_step' => null])->save();
    $this->department = insertRow('departments');
    [$this->managerAccount, $this->manager] = staffMember(departmentId: $this->department);
    [$this->account, $this->employee] = staffMember(employee: ['reports_to_employee_id' => $this->manager->id], departmentId: $this->department);
    $this->type = insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
    insertRow('leave_entitlements', ['employment_type_id' => $this->employee->employment_type_id, 'leave_type_id' => $this->type, 'days' => 10]);
    $this->hr = Admin::factory()->withPermissions(['attendance'])->create();
    // (a Saturday: Friday, the usual weekly off day, is no day to ask for leave on its own)
    $this->day = Carbon::now()->addDays(5);
});

afterEach(fn () => Carbon::setTestNow());

function askLeave($test, ?Carbon $from = null, ?Carbon $to = null, bool $half = false): LeaveRequest
{
    $from ??= $test->day;

    return $test->leaves->request($test->employee, $test->type, $from, $to ?? $from->copy(), $half, 'family');
}

describe('asking for leave', function () {
    it('goes to the person\'s manager, and uses up the days at once', function () {
        $leave = askLeave($this, $this->day, $this->day->copy()->addDay());

        expect($leave->status)->toBe('pending')
            ->and($this->leaves->mayDecide($leave, $this->managerAccount))->toBeTrue()
            ->and($this->leaves->mayDecide($leave, $this->hr))->toBeFalse()
            ->and($this->leaves->balance($this->employee, $this->type, $this->day->year))->toBe('8.0');
    });

    it('goes to a Super Admin for a Team Leader, who has no manager above to approve', function () {
        DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->employee->id]);
        $boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);

        $leave = askLeave($this);

        expect($this->leaves->mayDecide($leave, $boss))->toBeTrue()->and($this->leaves->mayDecide($leave, $this->managerAccount))->toBeFalse();
    });

    it('refuses a last day before the first, a request across two years and a date too far back', function () {
        expect(fn () => askLeave($this, $this->day, $this->day->copy()->subDay()))->toThrow(ValidationException::class)
            ->and(fn () => askLeave($this, Carbon::parse('2026-12-30'), Carbon::parse('2027-01-02')))->toThrow(ValidationException::class)
            ->and(fn () => askLeave($this, Carbon::now()->subDays(45)))->toThrow(ValidationException::class);
    });

    it('refuses more days than are left', function () {
        askLeave($this, $this->day, $this->day->copy()->addDays(8)); // 9 days

        askLeave($this, $this->day->copy()->addDays(21), $this->day->copy()->addDays(22)); // Sunday and Monday: 2 days, 1 left
    })->throws(ValidationException::class);

    it('refuses days that overlap leave already asked for', function () {
        askLeave($this, $this->day, $this->day->copy()->addDay());

        askLeave($this, $this->day->copy()->addDay(), $this->day->copy()->addDays(2));
    })->throws(ValidationException::class);

    it('allows a half day only for one day, and only when the office allows it', function () {
        $half = askLeave($this, $this->day, null, true);

        expect((float) $half->days)->toBe(0.5)
            ->and(fn () => askLeave($this, $this->day->copy()->addDays(3), $this->day->copy()->addDays(4), true))->toThrow(ValidationException::class);

        AttendanceSetting::current()->forceFill(['leave_min_unit' => 1])->save();

        expect(fn () => askLeave($this, $this->day->copy()->addDays(8), null, true))->toThrow(ValidationException::class);
    });

    it('refuses an unknown or inactive leave type', function () {
        DB::connection('admin')->table('leave_types')->where('id', $this->type)->update(['is_active' => false]);

        askLeave($this);
    })->throws(ValidationException::class);
});

describe('deciding', function () {
    beforeEach(fn () => $this->leave = askLeave($this));

    it('approves when the manager approves', function () {
        $this->leaves->decide($this->leave, true, null, $this->managerAccount);

        expect($this->leave->refresh()->status)->toBe('approved');
    });

    it('rejects when the manager rejects, and gives the days back', function () {
        $this->leaves->decide($this->leave, false, 'busy week', $this->managerAccount);

        expect($this->leave->refresh()->status)->toBe('rejected')->and($this->leaves->balance($this->employee, $this->type, $this->day->year))->toBe('10.0');
    });

    it('refuses a decision from someone who is not the approver', function () {
        $this->leaves->decide($this->leave, true, null, $this->hr);
    })->throws(ValidationException::class);

    it('does not let a person approve their own leave', function () {
        $this->leaves->decide($this->leave, true, null, $this->account);
    })->throws(ValidationException::class);

    it('tells the Team Leader about unfinished tasks when leave is approved', function () {
        [$leaderAccount, $leader] = staffMember(departmentId: $this->department);
        DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $leader->id]);
        $built = projectWithTask($this->department);
        DB::table('project_task_assignees')->insert(['project_task_id' => $built['task'], 'employee_id' => $this->employee->id, 'created_at' => now(), 'updated_at' => now()]);

        $this->leaves->decide($this->leave, true, null, $this->managerAccount);

        expect(StaffNotice::query()->where('admin_id', $leaderAccount->getKey())->where('title', 'like', '%will be on leave%')->exists())->toBeTrue();
    });
});

describe('cancelling', function () {
    it('cancels a pending request at once', function () {
        $leave = askLeave($this);

        $this->leaves->cancel($leave, $this->employee);

        expect($leave->refresh()->status)->toBe('cancelled')->and($this->leaves->balance($this->employee, $this->type, $this->day->year))->toBe('10.0');
    });

    it('asks HR to cancel approved leave, and gives the days back only when HR agrees', function () {
        $leave = askLeave($this);
        $this->leaves->decide($leave, true, null, $this->managerAccount);

        $this->leaves->cancel($leave->refresh(), $this->employee);

        expect($leave->refresh()->status)->toBe('cancel_requested')
            ->and($this->leaves->balance($this->employee, $this->type, $this->day->year))->toBe('9.0')
            ->and($this->leaves->mayDecide($leave, $this->hr))->toBeTrue();

        $this->leaves->decide($leave, true, null, $this->hr);

        expect($leave->refresh()->status)->toBe('cancelled')->and($this->leaves->balance($this->employee, $this->type, $this->day->year))->toBe('10.0');
    });

    it('keeps the leave when HR refuses the cancellation', function () {
        $leave = askLeave($this);
        $this->leaves->decide($leave, true, null, $this->managerAccount);
        $this->leaves->cancel($leave->refresh(), $this->employee);

        $this->leaves->decide($leave->refresh(), false, 'already booked', $this->hr);

        expect($leave->refresh()->status)->toBe('approved');
    });

    it('refuses someone else cancelling it, and leave that has already passed', function () {
        $leave = askLeave($this);
        [, $other] = staffMember();

        expect(fn () => $this->leaves->cancel($leave, $other))->toThrow(ValidationException::class);

        $this->leaves->decide($leave, true, null, $this->managerAccount);
        $leave->forceFill(['from_date' => now()->subDays(5), 'to_date' => now()->subDays(3)])->save();

        expect(fn () => $this->leaves->cancel($leave->refresh(), $this->employee))->toThrow(ValidationException::class);
    });
});

it('reads the yearly allowance for the person\'s employment type', function () {
    expect($this->leaves->entitled($this->employee, $this->type))->toBe('10.0');

    DB::connection('admin')->table('leave_entitlements')->where('leave_type_id', $this->type)->update(['days' => 21]);

    expect($this->leaves->entitled($this->employee, $this->type))->toBe('21.0');
});
