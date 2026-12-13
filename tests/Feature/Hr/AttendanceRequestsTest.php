<?php

use App\Models\Admin;
use App\Models\AttendanceRecord;
use App\Models\AttendanceRequest;
use App\Models\AttendanceSetting;
use App\Support\Attendance\AttendanceClock;
use App\Support\Attendance\AttendanceRequests;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 12:00', AttendanceClock::TIMEZONE));
    Mail::fake();
    AttendanceSetting::current()->forceFill(['office_start' => '09:00', 'office_end' => '18:00', 'grace_minutes' => 10, 'weekly_off_days' => [5]])->save();
    $this->requests = app(AttendanceRequests::class);
    $this->department = insertRow('departments');
    [$this->leaderAccount, $this->leader] = staffMember(departmentId: $this->department);
    DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->leader->id]);
    [$this->account, $this->employee] = staffMember(departmentId: $this->department);
    $this->hr = Admin::factory()->withPermissions(['attendance'])->create();
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
});

afterEach(fn () => Carbon::setTestNow());

function correction($test, string $date = '2026-12-10', string $start = '09:30', string $end = '17:30'): AttendanceRequest
{
    return $test->requests->submit($test->employee, 'correction', $date, $start, $end, 'forgot to sign in')->refresh();
}

describe('asking for a correction', function () {
    it('needs a start and a later end, and not a day that has not started', function () {
        expect(fn () => $this->requests->submit($this->employee, 'correction', '2026-12-10', null, null, 'x'))->toThrow(ValidationException::class)
            ->and(fn () => $this->requests->submit($this->employee, 'correction', '2026-12-10', '17:00', '09:00', 'x'))->toThrow(ValidationException::class)
            ->and(fn () => $this->requests->submit($this->employee, 'correction', '2026-12-20', '09:00', '17:00', 'x'))->toThrow(ValidationException::class);
    });

    it('refuses a day more than sixty days ago, and a kind it does not know', function () {
        expect(fn () => $this->requests->submit($this->employee, 'correction', '2026-09-01', '09:00', '17:00', 'x'))->toThrow(ValidationException::class)
            ->and(fn () => $this->requests->submit($this->employee, 'holiday', '2026-12-10', null, null, 'x'))->toThrow(ValidationException::class);
    });

    it('allows one waiting request per day', function () {
        correction($this);

        correction($this);
    })->throws(ValidationException::class);
});

describe('who decides', function () {
    it('goes to the Team Leader and then to HR for a correction', function () {
        $request = correction($this);

        expect($this->requests->mayDecide($request, $this->leaderAccount))->toBeTrue()
            ->and($this->requests->mayDecide($request, $this->hr))->toBeFalse();

        $this->requests->decide($request, true, null, $this->leaderAccount);

        expect($request->refresh()->status)->toBe('pending')->and($this->requests->mayDecide($request, $this->hr))->toBeTrue();

        $this->requests->decide($request, true, null, $this->hr);

        expect($request->refresh()->status)->toBe('approved');
    });

    it('goes to the Team Leader only for field work', function () {
        $request = $this->requests->submit($this->employee, 'field', '2026-12-10', null, null, 'client shoot');

        $this->requests->decide($request, true, null, $this->leaderAccount);

        expect($request->refresh()->status)->toBe('approved');
    });

    it('goes to a Super Admin for a Team Leader\'s own request', function () {
        $request = $this->requests->submit($this->leader, 'field', '2026-12-10', null, null, 'shoot')->refresh();

        expect($this->requests->mayDecide($request, $this->boss))->toBeTrue()->and($this->requests->mayDecide($request, $this->leaderAccount))->toBeFalse();
    });

    it('refuses a decision from anyone else, including the person asking', function () {
        $request = correction($this);

        expect(fn () => $this->requests->decide($request, true, null, $this->hr))->toThrow(ValidationException::class)
            ->and(fn () => $this->requests->decide($request, true, null, $this->account))->toThrow(ValidationException::class);
    });

    it('is rejected by either step and changes nothing', function () {
        $request = correction($this);

        $this->requests->decide($request, false, 'no proof', $this->leaderAccount);

        expect($request->refresh()->status)->toBe('rejected')->and(AttendanceRecord::query()->count())->toBe(0);
    });
});

describe('what an approval does', function () {
    it('makes the day\'s record with the corrected times, counting lateness from the grace time', function () {
        $request = correction($this, '2026-12-10', '09:40', '17:30');
        $this->requests->decide($request, true, null, $this->leaderAccount);
        $this->requests->decide($request->refresh(), true, null, $this->hr);

        $record = AttendanceRecord::query()->firstOrFail();

        expect($record->started_at->setTimezone(AttendanceClock::TIMEZONE)->format('H:i'))->toBe('09:40')
            ->and($record->ended_at->setTimezone(AttendanceClock::TIMEZONE)->format('H:i'))->toBe('17:30')
            ->and($record->late_minutes)->toBe(30)
            ->and($record->ended_by)->toBe('system');
    });

    it('changes the existing record of that day instead of adding a second', function () {
        $day = Carbon::parse('2026-12-10 04:00')->utc();
        insertRow('attendance_records', ['employee_id' => $this->employee->id, 'work_date' => '2026-12-10', 'started_at' => $day, 'start_source' => 'office', 'late_minutes' => 0]);
        $request = correction($this, '2026-12-10', '09:00', '16:00');
        $this->requests->decide($request, true, null, $this->leaderAccount);
        $this->requests->decide($request->refresh(), true, null, $this->hr);

        expect(AttendanceRecord::query()->count())->toBe(1)->and(AttendanceRecord::query()->first()->start_source)->toBe('office');
    });

    it('records field work as a full office day with no lateness', function () {
        $request = $this->requests->submit($this->employee, 'field', '2026-12-10', null, null, 'client shoot');
        $this->requests->decide($request, true, null, $this->leaderAccount);

        $record = AttendanceRecord::query()->firstOrFail();

        expect($record->start_source)->toBe('field')->and($record->late_minutes)->toBe(0)
            ->and($record->started_at->setTimezone(AttendanceClock::TIMEZONE)->format('H:i'))->toBe('09:00')
            ->and($record->ended_at->setTimezone(AttendanceClock::TIMEZONE)->format('H:i'))->toBe('18:00');
    });

    it('does nothing more when synced again after it was decided', function () {
        $request = $this->requests->submit($this->employee, 'field', '2026-12-10', null, null, 'x');
        $this->requests->decide($request, true, null, $this->leaderAccount);

        $this->requests->sync($request->refresh());

        expect(AttendanceRecord::query()->count())->toBe(1);
    });
});
