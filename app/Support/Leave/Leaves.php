<?php

namespace App\Support\Leave;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\AttendanceSetting;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\ProjectTask;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Attendance\AttendanceClock;
use App\Support\Orders\OrderNotifications;
use App\Support\Staff\OrgStructure;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Leave. Year is January to December; allowance is fixed per employment type
 * and unused days expire. Holidays and weekly off days inside a leave period count; off days at its start or end do not.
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
            ->whereIn('status', LeaveRequest::COUNTED)->whereBetween('from_date', [sprintf('%04d-01-01', $year), sprintf('%04d-12-31', $year)])->sum('days'));
    }

    public function balance(Employee $employee, int $leaveTypeId, int $year): string
    {
        return $this->left($this->entitled($employee, $leaveTypeId), $this->used($employee, $leaveTypeId, $year));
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

        if ($from->copy()->startOfDay()->lt($this->officeToday()->subDays(30))) {
            throw ValidationException::withMessages(['from_date' => 'That date is too far in the past.']);
        }

        // A weekly off day counts as leave only when it lies between leave days: off days at the start or the end of
        // the period are not leave, and a period made only of off days is refused.
        $offDays = $employee->offDays();
        $start = $from->copy()->startOfDay();
        $end = $to->copy()->startOfDay();

        while ($start->lte($end) && in_array($start->dayOfWeek, $offDays, true)) {
            $start->addDay();
        }

        while ($end->gte($start) && in_array($end->dayOfWeek, $offDays, true)) {
            $end->subDay();
        }

        if ($start->gt($end)) {
            throw ValidationException::withMessages(['from_date' => 'Those days are your weekly off days, so there is nothing to take leave for.']);
        }

        $days = $halfDay ? '0.5' : (string) ($start->diffInDays($end) + 1);

        if ($hours !== null) {
            $days = $this->hourlyDays($setting, $hours, $halfDay, $from, $to);
        }

        if (! DB::connection('admin')->table('leave_types')->where('id', $leaveTypeId)->where('is_active', true)->exists()) {
            throw ValidationException::withMessages(['leave_type_id' => 'Choose a leave type.']);
        }

        $approverAccount = null;

        $created = DB::connection('admin')->transaction(function () use ($employee, $leaveTypeId, $from, $to, $halfDay, $reason, $days, $hours, &$approverAccount): LeaveRequest {
            // The person's row is held while the checks run, so two requests sent at once cannot overlap or overdraw.
            Employee::query()->whereKey($employee->id)->lockForUpdate()->first();

            if (LeaveRequest::query()->where('employee_id', $employee->id)->whereIn('status', LeaveRequest::COUNTED)
                ->where('from_date', '<=', $to->toDateString())->where('to_date', '>=', $from->toDateString())->exists()) {
                throw ValidationException::withMessages(['from_date' => 'You already have leave on some of those days.']);
            }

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

            // The approver is the direct manager; if they are on approved leave today, it goes to their own manager, and
            // so on up, and to a Super Admin when nobody is left.
            $approverEmployee = $this->org->leaveApprover($employee);
            $away = false;

            for ($step = 0; $approverEmployee !== null && $step < 6 && $this->onLeaveToday($approverEmployee); $step++) {
                $away = true;
                $approverEmployee = $this->org->leaveApprover($approverEmployee);
            }

            $approver = $approverEmployee?->account;
            $approverAccount = $approver;
            $approval = $this->approvals->request(
                $leave,
                'leave',
                $employee->account,
                [$approver !== null ? 'admin:'.$approver->getKey() : 'super_admin'],
                ($hours === null ? "{$employee->full_name}: {$days} day(s) from {$from->toDateString()}" : "{$employee->full_name}: {$hours} hour(s) on {$from->toDateString()}").($away ? ' (the usual approver is on leave)' : ''),
            );
            $leave->update(['approval_request_id' => $approval->id]);

            return $leave;
        });

        // The approver is told (by email and in the portal): an approval waiting for them.
        $this->tell($this->approvers($approverAccount), 'Leave approval waiting for you', 'A leave request needs your decision', [
            "{$employee->full_name} asks for {$days} day(s) of leave, from {$from->format('d M Y')} to {$to->format('d M Y')}.".($reason ? " Reason: {$reason}" : ''),
        ], url('/staff/leave'), $employee->account);

        return $created;
    }

    /**
     * Who is asked to decide: the chosen approver, or the Super Admins (and the mother admin when there are none).
     *
     * @return array<int, Admin>
     */
    private function approvers(?Admin $approver): array
    {
        if ($approver !== null) {
            return [$approver];
        }

        $supers = Admin::query()->where('is_super_admin', false)->where('full_access', true)->get();

        return ($supers->isNotEmpty() ? $supers : Admin::query()->where('is_super_admin', true)->get())->all();
    }

    /**
     * @param  array<int, Admin>  $to
     * @param  array<int, string>  $lines
     */
    private function tell(array $to, string $subject, string $headline, array $lines, string $url, ?Admin $except = null): void
    {
        foreach ($to as $admin) {
            if ($except !== null && $admin->is($except)) {
                continue;
            }

            rescue(fn () => $this->notifications->toStaff($admin, $subject, $headline, $lines, 'Open', $url));
        }
    }

    /** The employee is told how their request was decided. */
    private function tellEmployee(LeaveRequest $leave, string $subject, string $headline, string $line): void
    {
        $account = $leave->employee?->account;

        if ($account !== null) {
            $this->tell([$account], $subject, $headline, [$line], url('/staff/leave'));
        }
    }

    private function onLeaveToday(Employee $employee): bool
    {
        $today = $this->officeToday()->toDateString();

        return LeaveRequest::query()->where('employee_id', $employee->id)->where('status', 'approved')
            ->where('from_date', '<=', $today)->where('to_date', '>=', $today)->exists();
    }

    /** The office's calendar day, which is ahead of the server's clock for the first hours of the night. */
    private function officeToday(): Carbon
    {
        return Carbon::parse(app(AttendanceClock::class)->today());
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
            $approval = ApprovalRequest::on('admin')->findOrFail($leave->approval_request_id);
            $rule = (string) $approval->steps()->where('status', 'pending')->value('rule');
            $this->approvals->cancel($approval, $by->account);
            $leave->update(['status' => 'cancelled']);

            // The approver is told it was withdrawn.
            $this->tell(
                $this->approvers(str_starts_with($rule, 'admin:') ? Admin::query()->find((int) substr($rule, 6)) : null),
                "{$by->full_name} withdrew a leave request",
                'Leave request withdrawn',
                ["{$by->full_name} withdrew the leave request from {$leave->from_date->format('d M Y')} to {$leave->to_date->format('d M Y')}."],
                url('/staff/leave'),
                $by->account,
            );

            return $leave;
        }

        if ($leave->status !== 'approved' || $leave->to_date->lt($this->officeToday())) {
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
                $this->tellEmployee($leave, 'Your leave request was approved', 'Leave approved', "Your leave from {$leave->from_date->format('d M Y')} to {$leave->to_date->format('d M Y')} was approved.");
            } elseif ($result === ApprovalRequest::REJECTED) {
                $leave->update(['status' => 'rejected']);
                $this->tellEmployee($leave, 'Your leave request was refused', 'Leave refused', "Your leave from {$leave->from_date->format('d M Y')} to {$leave->to_date->format('d M Y')} was not approved.");
            }
        } elseif ($leave->status === 'cancel_requested') {
            $result = ApprovalRequest::on('admin')->find($leave->cancel_approval_request_id)?->status;

            if ($result === ApprovalRequest::APPROVED) {
                $leave->update(['status' => 'cancelled']);
                $this->tellEmployee($leave, 'Your leave was cancelled', 'Leave cancelled', "Your leave from {$leave->from_date->format('d M Y')} was cancelled and the days are back.");
            } elseif ($result === ApprovalRequest::REJECTED) {
                $leave->update(['status' => 'approved']);
                $this->tellEmployee($leave, 'Your cancellation was refused', 'Leave stays', "Your request to cancel the leave from {$leave->from_date->format('d M Y')} was refused; the leave stays.");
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
    /**
     * Which of these requests the admin may decide (request id => true), with the approvals read once for the list.
     *
     * @param  iterable<int, LeaveRequest>  $leaves
     * @return array<int, bool>
     */
    public function decidable(iterable $leaves, Admin $admin): array
    {
        $leaves = collect($leaves);
        $waitingOn = fn (LeaveRequest $l): ?string => $l->status === 'cancel_requested' ? $l->cancel_approval_request_id : ($l->status === 'pending' ? $l->approval_request_id : null);
        $approvals = ApprovalRequest::on('admin')->with('steps')->whereIn('id', $leaves->map($waitingOn)->filter()->values())->get();

        // The subject is the leave itself: hand it over so it is not read again for each one.
        $byId = $leaves->keyBy('id');
        $approvals->each(fn (ApprovalRequest $a) => $a->setRelation('subject', $byId->get((int) $a->subject_id)));
        (new Collection($leaves->all()))->loadMissing(['employee.secondaryManagers', 'employee.department']);

        $allowed = $this->approvals->decidableAmong($approvals, $admin);

        return $leaves->mapWithKeys(fn (LeaveRequest $l): array => [$l->id => $allowed[$waitingOn($l)] ?? false])->all();
    }

    /**
     * Allowance and days left of each leave type for one person and year, in two queries however many types there are.
     *
     * @param  iterable<int, LeaveType>  $types
     * @return array<int, array{entitled: string, left: string}>
     */
    public function balances(Employee $employee, iterable $types, int $year): array
    {
        $entitled = DB::connection('admin')->table('leave_entitlements')->where('employment_type_id', $employee->employment_type_id)->pluck('days', 'leave_type_id');
        $used = LeaveRequest::query()->where('employee_id', $employee->id)->whereIn('status', LeaveRequest::COUNTED)
            ->whereBetween('from_date', [sprintf('%04d-01-01', $year), sprintf('%04d-12-31', $year)])
            ->toBase()->groupBy('leave_type_id')->selectRaw('leave_type_id, sum(days) as days')->pluck('days', 'leave_type_id');
        $result = [];

        foreach ($types as $type) {
            $days = (string) ($entitled[$type->id] ?? '0');
            $result[$type->id] = ['entitled' => $days, 'left' => $this->left($days, (string) (float) ($used[$type->id] ?? 0))];
        }

        return $result;
    }

    private function left(string $entitled, string $used): string
    {
        $left = rtrim((string) BigDecimal::of($entitled)->minus($used)->toScale(4, RoundingMode::HalfUp), '0');

        // At least one decimal ("10.0"), more only when hourly leave needs them.
        return str_ends_with($left, '.') ? $left.'0' : $left;
    }

    public function mayDecide(LeaveRequest $leave, Admin $admin): bool
    {
        $id = $leave->status === 'cancel_requested' ? $leave->cancel_approval_request_id : ($leave->status === 'pending' ? $leave->approval_request_id : null);
        $approval = $id === null ? null : ApprovalRequest::on('admin')->find($id);
        $step = $approval?->steps()->where('status', 'pending')->first();

        return $approval !== null && $step !== null && $this->approvals->canDecide($approval, $step, $admin);
    }
}
