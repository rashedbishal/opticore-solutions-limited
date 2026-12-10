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
        return (string) BigDecimal::of($this->entitled($employee, $leaveTypeId))->minus($this->used($employee, $leaveTypeId, $year))->toScale(1);
    }

    public function request(Employee $employee, int $leaveTypeId, Carbon $from, Carbon $to, bool $halfDay, ?string $reason): LeaveRequest
    {
        $unit = (float) AttendanceSetting::current()->leave_min_unit;

        if ($to->lt($from)) {
            throw ValidationException::withMessages(['to_date' => 'The last day cannot be before the first day.']);
        }

        if ($from->year !== $to->year) {
            throw ValidationException::withMessages(['to_date' => 'A request cannot cross into the next year. Send two requests.']);
        }

        if ($halfDay && ($unit > 0.5 || ! $from->isSameDay($to))) {
            throw ValidationException::withMessages(['half_day' => 'Half days are only possible for a single day, and only if the office allows them.']);
        }

        if ($from->startOfDay()->lt(now(config('app.timezone'))->startOfDay()->subDays(30))) {
            throw ValidationException::withMessages(['from_date' => 'That date is too far in the past.']);
        }

        $days = $halfDay ? '0.5' : (string) ($from->diffInDays($to) + 1);

        if (! DB::connection('admin')->table('leave_types')->where('id', $leaveTypeId)->where('is_active', true)->exists()) {
            throw ValidationException::withMessages(['leave_type_id' => 'Choose a leave type.']);
        }

        if (LeaveRequest::query()->where('employee_id', $employee->id)->whereIn('status', LeaveRequest::COUNTED)
            ->whereDate('from_date', '<=', $to)->whereDate('to_date', '>=', $from)->exists()) {
            throw ValidationException::withMessages(['from_date' => 'You already have leave on some of those days.']);
        }

        return DB::connection('admin')->transaction(function () use ($employee, $leaveTypeId, $from, $to, $halfDay, $reason, $days): LeaveRequest {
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
                'reason' => $reason,
                'status' => 'pending',
            ]);

            $approver = $this->org->leaveApprover($employee)?->account;
            $approval = $this->approvals->request(
                $leave,
                'leave',
                $employee->account,
                [$approver !== null ? 'admin:'.$approver->getKey() : 'super_admin'],
                "{$employee->full_name}: {$days} day(s) from {$from->toDateString()}",
            );
            $leave->update(['approval_request_id' => $approval->id]);

            return $leave;
        });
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
