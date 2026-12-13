<?php

namespace App\Support\Leave;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\AttendanceSetting;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\ProjectTask;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Orders\OrderNotifications;
use App\Support\Staff\OrgStructure;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Leave. Year is January to December; allowance is fixed per employment type
 * and unused days expire. Holidays and off days inside a leave period count.
 * The direct manager approves; a Team Leader's leave goes to a Super Admin.
 * Cancelling approved leave needs HR, and only then do the days come back.
 */
class Leaves
{
    public function __construct(
        private readonly ApprovalEngine $approvals,
        private readonly OrgStructure $org,
        private readonly OrderNotifications $notifications,
    ) {}

    public function entitled(Employee $employee, int $leaveTypeId): string
    {
        return (string) (DB::connection('admin')->table('leave_entitlements')
            ->where('employment_type_id', $employee->employment_type_id)->where('leave_type_id', $leaveTypeId)->value('days') ?? '0');
    }

    public function used(Employee $employee, int $leaveTypeId, int $year): string
    {
        return (string) (float) (LeaveRequest::query()->where('employee_id', $employee->id)->where('leave_type_id', $leaveTypeId)
            ->whereIn('status', LeaveRequest::COUNTED)->whereYear('from_date', $year)->sum('days'));
    }

    public function balance(Employee $employee, int $leaveTypeId, int $year): string
    {
        $left = (string) BigDecimal::of($this->entitled($employee, $leaveTypeId))->minus($this->used($employee, $leaveTypeId, $year))->toScale(4, RoundingMode::HalfUp);
        $left = rtrim($left, '0');

        // At least one decimal ("10.0"), more only when hourly leave needs them.
        return str_ends_with($left, '.') ? $left.'0' : $left;
    }

    public function request(Employee $employee, int $leaveTypeId, Carbon $from, Carbon $to, bool $halfDay, ?string $reason, ?string $hours = null): LeaveRequest
    {
        $setting = AttendanceSetting::current();
        $unit = (float) $setting->leave_min_unit;

        if ($to->lt($from)) {
            throw ValidationException::withMessages(['to_date' => 'The last day cannot be before the first day.']);
        }

        if ($from->year !== $to->year) {
            throw ValidationException::withMessages(['to_date' => 'A request cannot cross into the next year. Send two requests.']);
        }

        if ($halfDay && ($unit > 0.5 || ! $from->isSameDay($to))) {
            throw ValidationException::withMessages(['half_day' => 'Half days are only possible for a single day, and only if the office allows them.']);
        }

        if ($from->copy()->startOfDay()->lt(now(config('app.timezone'))->startOfDay()->subDays(30))) {
            throw ValidationException::withMessages(['from_date' => 'That date is too far in the past.']);
        }

        $days = $halfDay ? '0.5' : (string) ($from->diffInDays($to) + 1);

        if ($hours !== null) {
            $days = $this->hourlyDays($setting, $hours, $halfDay, $from, $to);
        }

        if (! DB::connection('admin')->table('leave_types')->where('id', $leaveTypeId)->where('is_active', true)->exists()) {
            throw ValidationException::withMessages(['leave_type_id' => 'Choose a leave type.']);
        }

        if (LeaveRequest::query()->where('employee_id', $employee->id)->whereIn('status', LeaveRequest::COUNTED)
            ->whereDate('from_date', '<=', $to)->whereDate('to_date', '>=', $from)->exists()) {
            throw ValidationException::withMessages(['from_date' => 'You already have leave on some of those days.']);
        }

        return DB::connection('admin')->transaction(function () use ($employee, $leaveTypeId, $from, $to, $halfDay, $reason, $days, $hours): LeaveRequest {
            if (BigDecimal::of($this->balance($employee, $leaveTypeId, $from->year))->isLessThan($days)) {
                throw ValidationException::withMessages(['leave_type_id' => 'You do not have enough days left of this leave this year.']);
            }

            $leave = LeaveRequest::create([
                'employee_id' => $employee->id,
                'leave_type_id' => $leaveTypeId,
                'from_date' => $from->toDateString(),
                'to_date' => $to->toDateString(),
                'days' => $days,
                'half_day' => $halfDay,
                'hours' => $hours,
                'reason' => $reason,
                'status' => 'pending',
            ]);

            $approver = $this->org->leaveApprover($employee)?->account;
            $approval = $this->approvals->request(
                $leave,
                'leave',
                $employee->account,
                [$approver !== null ? 'admin:'.$approver->getKey() : 'super_admin'],
                $hours === null ? "{$employee->full_name}: {$days} day(s) from {$from->toDateString()}" : "{$employee->full_name}: {$hours} hour(s) on {$from->toDateString()}",
            );
            $leave->update(['approval_request_id' => $approval->id]);

            return $leave;
        });
    }

    /**
     * Hourly leave is one day, in the office's step, and shorter than a whole
     * leave day (otherwise ask for the day). Returns the days it comes to.
     */
    private function hourlyDays(AttendanceSetting $setting, string $hours, bool $halfDay, Carbon $from, Carbon $to): string
    {
        $step = $setting->leave_hour_step;
        $perDay = BigDecimal::of((string) $setting->leave_hours_per_day);

        if ($step === null) {
            throw ValidationException::withMessages(['hours' => 'Hourly leave is not switched on.']);
        }

        if ($halfDay || ! $from->isSameDay($to)) {
            throw ValidationException::withMessages(['hours' => 'Hourly leave is for one day, and cannot be a half day too.']);
        }

        $amount = BigDecimal::of($hours);

        if (! $amount->isGreaterThan(0) || $amount->isGreaterThanOrEqualTo($perDay)) {
            throw ValidationException::withMessages(['hours' => "Ask for less than {$perDay} hours, or take a full day."]);
        }

        if (! $amount->remainder(BigDecimal::of((string) $step))->isZero()) {
            throw ValidationException::withMessages(['hours' => "Hours must be in steps of {$step}."]);
        }

        return (string) $amount->dividedBy($perDay, 4, RoundingMode::HalfUp);
    }

    public function decide(LeaveRequest $leave, bool $approve, ?string $comment, Admin $by): LeaveRequest
    {
        $approval = $this->pending($leave->status === 'cancel_requested' ? $leave->cancel_approval_request_id : $leave->approval_request_id, $by);

        $approve ? $this->approvals->approve($approval, $by, $comment) : $this->approvals->reject($approval, $by, $comment);

        return $this->sync($leave->refresh());
    }

    /**
     * An employee withdraws leave. Not yet approved: gone at once. Approved:
     * HR must agree before the days return.
     */
    public function cancel(LeaveRequest $leave, Employee $by): LeaveRequest
    {
        if ($leave->employee_id !== $by->id) {
            throw ValidationException::withMessages(['leave' => 'This is not your leave.']);
        }

        if ($leave->status === 'pending') {
            $this->approvals->cancel(ApprovalRequest::on('admin')->findOrFail($leave->approval_request_id), $by->account);
            $leave->update(['status' => 'cancelled']);

            return $leave;
        }

        if ($leave->status !== 'approved' || $leave->to_date->lt(now()->startOfDay())) {
            throw ValidationException::withMessages(['leave' => 'This leave cannot be cancelled.']);
        }

        $approval = $this->approvals->request($leave, 'leave_cancel', $by->account, ['permission:attendance'], "Cancel leave of {$by->full_name} from {$leave->from_date->toDateString()}");
        $leave->update(['status' => 'cancel_requested', 'cancel_approval_request_id' => $approval->id]);

        return $leave;
    }

    /**
     * Apply an approval result to the request.
     */
    public function sync(LeaveRequest $leave): LeaveRequest
    {
        if ($leave->status === 'pending') {
            $result = ApprovalRequest::on('admin')->find($leave->approval_request_id)?->status;

            if ($result === ApprovalRequest::APPROVED) {
                $leave->update(['status' => 'approved']);
                $this->alertTeamLeader($leave);
            } elseif ($result === ApprovalRequest::REJECTED) {
                $leave->update(['status' => 'rejected']);
            }
        } elseif ($leave->status === 'cancel_requested') {
            $result = ApprovalRequest::on('admin')->find($leave->cancel_approval_request_id)?->status;

            if ($result === ApprovalRequest::APPROVED) {
                $leave->update(['status' => 'cancelled']);
            } elseif ($result === ApprovalRequest::REJECTED) {
                $leave->update(['status' => 'approved']);
            }
        }

        return $leave;
    }

    /**
     * ATT-23: tell the Team Leader which unfinished tasks the person has while away.
     */
    private function alertTeamLeader(LeaveRequest $leave): void
    {
        $employee = $leave->employee;
        $leader = $employee->department?->teamLeader?->account;
        $tasks = ProjectTask::query()
            ->whereIn('id', DB::table('project_task_assignees')->where('employee_id', $employee->id)->pluck('project_task_id'))
            ->whereHas('status', fn ($q) => $q->where('is_finished', false))->pluck('title')->all();

        if ($leader === null || $tasks === []) {
            return;
        }

        $this->notifications->toStaff(
            $leader,
            "{$employee->full_name} will be on leave",
            'Tasks may need a new person',
            ["{$employee->full_name} is on leave from {$leave->from_date->format('d M')} to {$leave->to_date->format('d M Y')} and still has: ".implode(', ', array_slice($tasks, 0, 8)).'.'],
            'Open projects',
            route('admin.projects.index'),
        );
    }

    private function pending(?string $approvalId, Admin $by): ApprovalRequest
    {
        $approval = ApprovalRequest::on('admin')->find($approvalId);
        $step = $approval?->steps()->where('status', 'pending')->first();

        if ($approval === null || $step === null || ! $this->approvals->canDecide($approval, $step, $by)) {
            throw ValidationException::withMessages(['leave' => 'You cannot decide this request.']);
        }

        return $approval;
    }

    /**
     * Can this admin decide the request right now?
     */
    public function mayDecide(LeaveRequest $leave, Admin $admin): bool
    {
        $id = $leave->status === 'cancel_requested' ? $leave->cancel_approval_request_id : ($leave->status === 'pending' ? $leave->approval_request_id : null);
        $approval = $id === null ? null : ApprovalRequest::on('admin')->find($id);
        $step = $approval?->steps()->where('status', 'pending')->first();

        return $approval !== null && $step !== null && $this->approvals->canDecide($approval, $step, $admin);
    }
}
