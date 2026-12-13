<?php

use App\Models\Admin;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSetting;
use App\Models\CompanyHoliday;
use App\Support\Attendance\AttendanceClock;
use Illuminate\Support\Carbon;

beforeEach(function () {
    $this->clock = app(AttendanceClock::class);
    AttendanceSetting::current()->forceFill(['office_start' => '09:00', 'office_end' => '18:00', 'grace_minutes' => 10, 'office_ips' => null, 'weekly_off_days' => [5]])->save();
    [$this->account, $this->employee] = staffMember();
});

afterEach(fn () => Carbon::setTestNow());

/** Pretend it is this local (Dhaka) time. */
function dhaka(string $at): void
{
    Carbon::setTestNow(Carbon::parse($at, AttendanceClock::TIMEZONE));
}

describe('where a person may start the day from', function () {
    it('is open to anywhere when no office address is set', function () {
        expect($this->clock->source($this->employee, '203.0.113.9'))->toBe('open');
    });

    it('is the office when the address is in the office range', function () {
        AttendanceSetting::current()->forceFill(['office_ips' => "10.20.30.0/24\n198.51.100.7"])->save();

        expect($this->clock->source($this->employee, '10.20.30.99'))->toBe('office')
            ->and($this->clock->source($this->employee, '198.51.100.7'))->toBe('office');
    });

    it('is remote only on a day HR approved, and nothing otherwise', function () {
        AttendanceSetting::current()->forceFill(['office_ips' => '10.20.30.0/24'])->save();

        expect($this->clock->source($this->employee, '203.0.113.9'))->toBeNull();

        insertRow('remote_work_days', ['employee_id' => $this->employee->id, 'work_date' => $this->clock->today()]);

        expect($this->clock->source($this->employee, '203.0.113.9'))->toBe('remote');
    });
});

describe('signing in', function () {
    it('starts the day for an employee', function () {
        dhaka('2026-12-14 09:05');

        expect($this->clock->onSignIn($this->account, '127.0.0.1'))->toBeNull();

        $record = AttendanceRecord::query()->firstOrFail();

        expect($record->employee_id)->toBe($this->employee->id)->and($record->late_minutes)->toBe(0)->and($record->start_source)->toBe('open');
    });

    it('refuses someone away from the office on a day that is not remote, and records nothing', function () {
        AttendanceSetting::current()->forceFill(['office_ips' => '10.20.30.0/24'])->save();

        expect($this->clock->onSignIn($this->account, '203.0.113.9'))->toContain('office network')->and(AttendanceRecord::query()->count())->toBe(0);
    });

    it('does nothing for an admin with no employee record', function () {
        $boss = Admin::factory()->create();

        expect($this->clock->onSignIn($boss, '127.0.0.1'))->toBeNull()->and(AttendanceRecord::query()->count())->toBe(0);
    });

    it('does nothing for someone who has left', function () {
        DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['status' => 'former']);

        expect($this->clock->onSignIn($this->account, '127.0.0.1'))->toBeNull()->and(AttendanceRecord::query()->count())->toBe(0);
    });

    it('counts minutes late only after the grace time', function (string $time, int $late) {
        dhaka("2026-12-14 {$time}");

        $record = $this->clock->start($this->employee, '127.0.0.1', 'open');

        expect($record->late_minutes)->toBe($late);
    })->with([['09:10', 0], ['09:11', 1], ['10:30', 80]]);

    it('marks a day off on the weekly off day', function () {
        dhaka('2026-12-18 09:00'); // a Friday

        expect($this->clock->start($this->employee, '127.0.0.1', 'open')->is_off_day)->toBeTrue();
    });

    it('marks a day off on a company holiday', function () {
        dhaka('2026-12-14 09:00');
        CompanyHoliday::create(['name' => 'Victory Day', 'holiday_on' => '2026-12-14']);

        expect($this->clock->start($this->employee, '127.0.0.1', 'open')->is_off_day)->toBeTrue();
    });

    it('resumes the same day when signing in again, never making a second record', function () {
        dhaka('2026-12-14 09:00');
        $first = $this->clock->start($this->employee, '127.0.0.1', 'open');
        $this->clock->end($first, 'employee');

        $again = $this->clock->start($this->employee, '127.0.0.1', 'open');

        expect($again->id)->toBe($first->id)->and($again->ended_at)->toBeNull()->and(AttendanceRecord::query()->count())->toBe(1);
    });
});

describe('breaks and ending the day', function () {
    beforeEach(function () {
        dhaka('2026-12-14 09:00');
        $this->record = $this->clock->start($this->employee, '127.0.0.1', 'open');
    });

    it('starts and stops a break, adding up the minutes', function () {
        dhaka('2026-12-14 13:00');
        $this->clock->toggleBreak($this->record);

        expect($this->clock->breaks($this->record)['on_break'])->toBeTrue();

        dhaka('2026-12-14 13:45');
        $this->clock->toggleBreak($this->record);

        expect($this->clock->breaks($this->record))->toBe(['minutes' => 45, 'on_break' => false]);
    });

    it('finds the open day, and none once it has ended', function () {
        expect($this->clock->open($this->employee)?->id)->toBe($this->record->id);

        $this->clock->end($this->record, 'employee');

        expect($this->clock->open($this->employee))->toBeNull()->and($this->clock->dayEnded($this->account))->toBeTrue();
    });

    it('does not count a break past the end of the day', function () {
        dhaka('2026-12-14 17:00');
        $this->clock->toggleBreak($this->record);
        dhaka('2026-12-14 17:30');
        $this->clock->end($this->record, 'employee');
        dhaka('2026-12-14 20:00');

        expect($this->clock->breaks($this->record->refresh())['minutes'])->toBe(30)->and($this->clock->breaks($this->record)['on_break'])->toBeFalse();
    });
});

describe('a forgotten end of day', function () {
    it('closes an open day at office end time once that time has passed', function () {
        dhaka('2026-12-14 09:00');
        $record = $this->clock->start($this->employee, '127.0.0.1', 'open');
        dhaka('2026-12-14 21:00');

        expect($this->clock->closeForgotten())->toBe(1);

        $record->refresh();

        expect($record->ended_by)->toBe('system')->and($record->ended_at->setTimezone(AttendanceClock::TIMEZONE)->format('H:i'))->toBe('18:00');
    });

    it('leaves a day alone while office hours are still running', function () {
        dhaka('2026-12-14 09:00');
        $this->clock->start($this->employee, '127.0.0.1', 'open');
        dhaka('2026-12-14 15:00');

        expect($this->clock->closeForgotten())->toBe(0);
    });

    it('uses the season\'s hours when there is one', function () {
        insertRow('attendance_seasons', ['name' => 'Ramadan', 'from_date' => '2026-12-01', 'to_date' => '2026-12-31', 'office_start' => '09:00', 'office_end' => '15:00']);
        dhaka('2026-12-14 09:00');
        $record = $this->clock->start($this->employee, '127.0.0.1', 'open');
        dhaka('2026-12-14 16:00');

        $this->clock->closeForgotten();

        expect($record->refresh()->ended_at->setTimezone(AttendanceClock::TIMEZONE)->format('H:i'))->toBe('15:00');
    });
});
