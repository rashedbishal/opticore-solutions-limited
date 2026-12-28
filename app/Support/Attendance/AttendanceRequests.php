<?php

namespace App\Support\Attendance;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\AttendanceRecord;
use App\Models\AttendanceRequest;
use App\Models\AttendanceSetting;
use App\Models\CompanyHoliday;
use App\Models\Employee;
use App\Models\StaffNotice;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Audit\AuditLogger;
use App\Support\Orders\OrderNotifications;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Fixing a wrong attendance day (Team Leader, then HR) and marking a day as
 * field work (Team Leader). A Team Leader's own request goes to a Super Admin.
 */
class AttendanceRequests
{
    public function __construct(private readonly ApprovalEngine $approvals, private readonly OrderNotifications $notifications) {}

    public function submit(Employee $employee, string $kind, string $date, ?string $start, ?string $end, string $reason): AttendanceRequest
    {
        $day = Carbon::parse($date, AttendanceClock::TIMEZONE);

        if ($day->isFuture() && $kind === 'correction') {
            throw ValidationException::withMessages(['work_date' => 'You can only correct a day that has started.']);
        }

        if ($day->lt(now(AttendanceClock::TIMEZONE)->subDays(60))) {
            throw ValidationException::withMessages(['work_date' => 'That day is too long ago. Ask HR.']);
        }

        if ($kind === 'correction') {
            if ($start === null || $end === null || $end <= $start) {
                throw ValidationException::withMessages(['new_end' => 'Give a start time and a later end time.']);
            }
        } elseif ($kind !== 'field') {
            throw ValidationException::withMessages(['kind' => 'Choose correction or field work.']);
        }

        $created = DB::connection('admin')->transaction(function () use ($employee, $kind, $day, $start, $end, $reason): AttendanceRequest {
            // The person's row is held, so the same day cannot be asked twice at once.
            Employee::query()->whereKey($employee->id)->lockForUpdate()->first();

            if (AttendanceRequest::query()->where('employee_id', $employee->id)->where('status', 'pending')->where('work_date', $day->toDateString())->exists()) {
                throw ValidationException::withMessages(['work_date' => 'You already have a request waiting for that day.']);
            }

            $request = AttendanceRequest::create([
                'employee_id' => $employee->id,
                'kind' => $kind,
                'work_date' => $day->toDateString(),
                'new_start' => $kind === 'correction' ? $start : null,
                'new_end' => $kind === 'correction' ? $end : null,
                'reason' => $reason,
            ]);

            $leader = $employee->isTeamLeader() ? null : $employee->department?->teamLeader?->account;
            $first = $leader !== null && ! $leader->is($employee->account) ? 'admin:'.$leader->getKey() : 'super_admin';
            $rules = $kind === 'correction' ? [$first, 'permission:attendance'] : [$first];

            $approval = $this->approvals->request($request, 'attendance_'.$kind, $employee->account, $rules, "{$employee->full_name}: {$kind} for {$day->toDateString()}");
            $request->update(['approval_request_id' => $approval->id]);

            return $request;
        });

        $this->tellApprovers($created, withSuperAdmins: true);

        return $created;
    }

    /** The alert address of one request, so its alerts can be taken away once it is settled. */
    private function link(AttendanceRequest $request): string
    {
        return url('/admin/attendance')."?request={$request->id}";
    }

    /** Whoever can decide the waiting step is told; a new request is also put in front of the Super Admins. */
    private function tellApprovers(AttendanceRequest $request, bool $withSuperAdmins = false): void
    {
        $approval = ApprovalRequest::on('admin')->find($request->approval_request_id);
        $step = $approval?->steps()->where('status', 'pending')->first();

        if ($approval === null || $step === null) {
            return;
        }

        $to = $this->approvals->eligibleApprovers($approval, $step);

        if ($withSuperAdmins) {
            $to = $to->concat(Admin::query()->where('full_access', true)->whereNull('disabled_at')->get()
                ->filter(fn (Admin $a): bool => $this->approvals->settlesAlone($approval, $a) && ! $a->isMotherAdmin()));
        }

        foreach ($to->unique(fn (Admin $a): int => $a->getKey()) as $admin) {
            rescue(fn () => $this->notifications->toStaff($admin, 'Attendance request waiting for your approval', 'An attendance request needs a decision', [(string) $approval->reason], 'Open', $this->link($request)));
        }
    }

    public function decide(AttendanceRequest $request, bool $approve, ?string $comment, Admin $by): AttendanceRequest
    {
        $approval = ApprovalRequest::on('admin')->find($request->approval_request_id);
        $step = $approval?->steps()->where('status', 'pending')->first();

        if ($approval === null || $step === null || ! $this->approvals->canDecide($approval, $step, $by)) {
            throw ValidationException::withMessages(['request' => 'You cannot decide this request.']);
        }

        $approve ? $this->approvals->approve($approval, $by, $comment) : $this->approvals->reject($approval, $by, $comment);

        $request = $this->sync($request->refresh());

        // What was waiting for people is out of date now: take it away, then tell whoever is next.
        StaffNotice::query()->where('url', $this->link($request))->delete();

        if ($request->status === 'pending') {
            $this->tellApprovers($request, withSuperAdmins: true);
        }

        return $request;
    }

    /**
     * Which of these pending requests the admin may decide (request id => true), loading the approvals once.
     *
     * @param  iterable<int, AttendanceRequest>  $requests
     * @return array<int, bool>
     */
    public function decidable(iterable $requests, Admin $admin): array
    {
        $requests = collect($requests);
        $approvals = ApprovalRequest::on('admin')->with('steps')->whereIn('id', $requests->pluck('approval_request_id')->filter())->get();
        $allowed = $this->approvals->decidableAmong($approvals, $admin);
        $result = [];

        foreach ($requests as $request) {
            $result[$request->id] = $request->status === 'pending' && ($allowed[$request->approval_request_id] ?? false);
        }

        return $result;
    }

    public function mayDecide(AttendanceRequest $request, Admin $admin): bool
    {
        $approval = $request->status === 'pending' ? ApprovalRequest::on('admin')->find($request->approval_request_id) : null;
        $step = $approval?->steps()->where('status', 'pending')->first();

        return $approval !== null && $step !== null && $this->approvals->canDecide($approval, $step, $admin);
    }

    public function sync(AttendanceRequest $request): AttendanceRequest
    {
        if ($request->status !== 'pending') {
            return $request;
        }

        $result = ApprovalRequest::on('admin')->find($request->approval_request_id)?->status;

        if ($result === ApprovalRequest::APPROVED) {
            $this->apply($request);
            $request->update(['status' => 'approved']);
        } elseif ($result === ApprovalRequest::REJECTED) {
            $request->update(['status' => 'rejected']);
        }

        return $request;
    }

    private function apply(AttendanceRequest $request): void
    {
        $settings = AttendanceSetting::current();
        $date = $request->work_date->toDateString();
        $at = fn (string $time): Carbon => Carbon::parse("{$date} {$time}", AttendanceClock::TIMEZONE)->utc();

        $hours = $settings->hoursOn($date);
        $start = $request->kind === 'field' ? $hours['start'] : $request->new_start;
        $end = $request->kind === 'field' ? $hours['end'] : $request->new_end;
        $existing = AttendanceRecord::query()->where('employee_id', $request->employee_id)->where('work_date', $date)->first();
        // A correction on a weekly off day or a holiday is still work on an off day (it is paid as the admin set).
        $offDay = in_array(Carbon::parse($date)->dayOfWeek, Employee::query()->find($request->employee_id)?->offDays() ?? $settings->weekly_off_days, true) || CompanyHoliday::closedOn($date) !== null;
        $values = [
            'started_at' => $at((string) $start),
            'ended_at' => $at((string) $end),
            'ended_by' => 'system',
            'start_source' => $request->kind === 'field' ? 'field' : ($existing === null ? 'open' : $existing->start_source),
            'late_minutes' => $request->kind === 'field' ? 0 : max(0, (int) $at($hours['start'])->addMinutes($settings->grace_minutes)->diffInMinutes($at((string) $start), false)),
        ];

        $existing !== null
            ? $existing->update($values)
            : AttendanceRecord::create($values + ['employee_id' => $request->employee_id, 'work_date' => $date, 'is_off_day' => $offDay]);

        // The record itself is not audited (every sign-in would write one), so a manual change is written down here.
        app(AuditLogger::class)->record($request, 'attendance_applied', $existing === null ? [] : ['started_at' => (string) $existing->started_at, 'ended_at' => (string) $existing->ended_at], ['date' => $date, 'start' => $start, 'end' => $end, 'kind' => $request->kind], $request->reason);
    }
}
