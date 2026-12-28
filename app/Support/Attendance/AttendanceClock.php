<?php

namespace App\Support\Attendance;

use App\Models\Admin;
use App\Models\AttendanceBreak;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSetting;
use App\Models\CompanyHoliday;
use App\Models\Employee;
use App\Models\RemoteWorkDay;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\IpUtils;

/**
 * Working hours. Signing in starts the day; the end-work button, or the office
 * end time if it is forgotten, ends it. Days are counted in Asia/Dhaka.
 */
class AttendanceClock
{
    public const TIMEZONE = 'Asia/Dhaka';

    public function today(): string
    {
        return now(self::TIMEZONE)->toDateString();
    }

    /**
     * Called right after a correct password. Returns a message when this
     * person may not sign in from here today, otherwise records the start.
     */
    public function onSignIn(Admin $admin, ?string $ip, bool $record = true): ?string
    {
        $employee = Employee::query()->where('admin_id', $admin->getKey())->first();

        if ($employee === null || ! in_array($employee->status, ['active', 'offboarding'], true)) {
            return null;
        }

        $source = $this->source($employee, $ip);

        if ($source === null) {
            return 'You can only sign in from the office network, or on a remote day approved by HR.';
        }

        // (with a two-step code still to come, the start is written once the code is right, not at the password)
        if ($record) {
            $this->start($employee, $ip, $source);
        }

        return null;
    }

    /**
     * office, remote or open (no office address set up), or null when not allowed.
     */
    public function source(Employee $employee, ?string $ip): ?string
    {
        $ranges = $this->officeRanges();

        if ($ranges === []) {
            return 'open';
        }

        if ($ip !== null && IpUtils::checkIp($ip, $ranges)) {
            return 'office';
        }

        return RemoteWorkDay::query()->where('employee_id', $employee->id)->where('work_date', $this->today())->exists() ? 'remote' : null;
    }

    public function start(Employee $employee, ?string $ip, string $source): AttendanceRecord
    {
        $settings = AttendanceSetting::current();
        $date = $this->today();
        $existing = AttendanceRecord::query()->where('employee_id', $employee->id)->where('work_date', $date)->first();

        // Signing in again after ending the day simply resumes it.
        if ($existing !== null) {
            $existing->update(['ended_at' => null, 'ended_by' => null]);

            return $existing;
        }

        $now = now();
        $opens = Carbon::parse("{$date} {$settings->hoursOn($date)['start']}", self::TIMEZONE)->addMinutes($settings->grace_minutes);

        // (two sign-ins at the same moment: the second takes the row the first one wrote)
        return AttendanceRecord::query()->createOrFirst(['employee_id' => $employee->id, 'work_date' => $date], [
            'started_at' => $now,
            'start_ip' => $ip,
            'start_source' => $source,
            'late_minutes' => $now->greaterThan($opens) ? (int) $opens->diffInMinutes($now) : 0,
            'is_off_day' => in_array(now(self::TIMEZONE)->dayOfWeek, $employee->offDays(), true) || CompanyHoliday::closedOn($date) !== null,
        ]);
    }

    public function open(Employee $employee): ?AttendanceRecord
    {
        return AttendanceRecord::query()->where('employee_id', $employee->id)->where('work_date', $this->today())->whereNull('ended_at')->first();
    }

    /**
     * Start a break, or finish the one that is running.
     */
    public function toggleBreak(AttendanceRecord $record): void
    {
        DB::connection('admin')->transaction(function () use ($record): void {
            // The day is held so two presses at once cannot start two breaks.
            AttendanceRecord::query()->whereKey($record->id)->lockForUpdate()->first();
            $running = AttendanceBreak::query()->where('attendance_record_id', $record->id)->whereNull('ended_at')->first();

            if ($running !== null) {
                $running->update(['ended_at' => now()]);

                return;
            }

            AttendanceBreak::create(['attendance_record_id' => $record->id, 'started_at' => now()]);
        });
    }

    /**
     * Minutes spent on breaks that day, and whether one is running now.
     *
     * @return array{minutes: int, on_break: bool}
     */
    public function breaks(AttendanceRecord $record): array
    {
        $breaks = AttendanceBreak::query()->where('attendance_record_id', $record->id)->get();
        // A break never runs past the end of the working day.
        $minutes = $breaks->sum(fn (AttendanceBreak $b): int => (int) $b->started_at->diffInMinutes($b->ended_at ?? $record->ended_at ?? now()));

        return ['minutes' => (int) $minutes, 'on_break' => $record->ended_at === null && $breaks->contains(fn (AttendanceBreak $b): bool => $b->ended_at === null)];
    }

    /**
     * Break minutes for many days at once (record id => minutes), with one query instead of one per person.
     *
     * @param  iterable<int, AttendanceRecord>  $records
     * @return array<int, array{minutes: int, on_break: bool}>
     */
    public function breaksFor(iterable $records): array
    {
        $records = collect($records)->keyBy('id');
        $breaks = AttendanceBreak::query()->whereIn('attendance_record_id', $records->keys())->get()->groupBy('attendance_record_id');
        $result = [];

        foreach ($records as $id => $record) {
            $own = $breaks->get($id, collect());
            $minutes = $own->sum(fn (AttendanceBreak $b): int => (int) $b->started_at->diffInMinutes($b->ended_at ?? $record->ended_at ?? now()));
            $result[$id] = ['minutes' => (int) $minutes, 'on_break' => $record->ended_at === null && $own->contains(fn (AttendanceBreak $b): bool => $b->ended_at === null)];
        }

        return $result;
    }

    public function end(AttendanceRecord $record, string $by): AttendanceRecord
    {
        $record->update(['ended_at' => now(), 'ended_by' => $by]);

        return $record;
    }

    /**
     * Forgotten end-work: close every open day at the office end time (ATT-10).
     * A day still running before office end is left alone.
     */
    public function closeForgotten(): int
    {
        $settings = AttendanceSetting::current();
        $closed = 0;
        $endOf = []; // (the office end time is the same for everyone on a date, so ask once per date, not once per person)

        AttendanceRecord::query()->whereNull('ended_at')->each(function (AttendanceRecord $record) use ($settings, &$closed, &$endOf): void {
            $date = $record->work_date->toDateString();
            $end = Carbon::parse($date.' '.($endOf[$date] ??= $settings->hoursOn($date)['end']), self::TIMEZONE);

            if (now()->lessThan($end)) {
                return;
            }

            // Times are stored in UTC; the office end time is a Dhaka clock time.
            $record->update(['ended_at' => $end->greaterThan($record->started_at) ? $end->copy()->utc() : $record->started_at, 'ended_by' => 'system']);
            $closed++;
        });

        return $closed;
    }

    /**
     * Has this employee's day been ended (so their session should stop)?
     */
    public function dayEnded(Admin $admin): bool
    {
        $employee = Employee::query()->where('admin_id', $admin->getKey())->first();

        if ($employee === null) {
            return false;
        }

        $record = AttendanceRecord::query()->where('employee_id', $employee->id)->where('work_date', $this->today())->first();

        return $record !== null && $record->ended_at !== null;
    }

    /**
     * @return array<int, string>
     */
    private function officeRanges(): array
    {
        return array_values(array_filter(array_map('trim', preg_split('/\R/', (string) AttendanceSetting::current()->office_ips) ?: [])));
    }
}
