<?php

namespace App\Support\Attendance;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\AttendanceRecord;
use App\Models\AttendanceRequest;
use App\Models\AttendanceSetting;
use App\Models\CompanyHoliday;
use App\Models\Employee;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Audit\AuditLogger;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Fixing a wrong attendance day (Team Leader, then HR) and marking a day as
 * field work (Team Leader). A Team Leader's own request goes to a Super Admin.
 */
class AttendanceRequests
{
    public function __construct(private readonly ApprovalEngine $approvals) {}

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

        if (AttendanceRequest::query()->where('employee_id', $employee->id)->where('status', 'pending')->where('work_date', $day->toDateString())->exists()) {
            throw ValidationException::withMessages(['work_date' => 'You already have a request waiting for that day.']);
        }

        return DB::connection('admin')->transaction(function () use ($employee, $kind, $day, $start, $end, $reason): AttendanceRequest {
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
    }

    public function decide(AttendanceRequest $request, bool $approve, ?string $comment, Admin $by): AttendanceRequest
    {
        $approval = ApprovalRequest::on('admin')->find($request->approval_request_id);
        $step = $approval?->steps()->where('status', 'pending')->first();

        if ($approval === null || $step === null || ! $this->approvals->canDecide($approval, $step, $by)) {
            throw ValidationException::withMessages(['request' => 'You cannot decide this request.']);
        }

        $approve ? $this->approvals->approve($approval, $by, $comment) : $this->approvals->reject($approval, $by, $comment);

        return $this->sync($request->refresh());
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
        $approvals = ApprovalRequest::on('admin')->with('steps')->whereIn('id', $requests->pluck('approval_request_id')->filter())->get()->keyBy('id');
        $result = [];

        foreach ($requests as $request) {
            $approval = $request->status === 'pending' ? $approvals->get($request->approval_request_id) : null;
            $step = $approval?->steps->firstWhere('status', 'pending');
            $result[$request->id] = $approval !== null && $step !== null && $this->approvals->canDecide($approval, $step, $admin);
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
