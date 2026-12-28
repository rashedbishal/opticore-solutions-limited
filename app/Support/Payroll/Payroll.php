<?php

namespace App\Support\Payroll;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSetting;
use App\Models\CompanyHoliday;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\Offboarding;
use App\Models\PayItem;
use App\Models\PayrollAdjustment;
use App\Models\PayrollRun;
use App\Models\Payslip;
use App\Models\Salary;
use App\Models\SalaryAdvance;
use App\Support\AgencySettings;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Attendance\AttendanceClock;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Monthly payroll. Pay is by calendar days (PAY-08); a working day with no
 * attendance and no approved leave is unpaid and cut by gross / days in month
 * (ATT-31). Allowances and deductions are plain per-person items (PAY-03).
 * A Super Admin approves the run; then it is marked paid.
 */
class Payroll
{
    public function __construct(private readonly ApprovalEngine $approvals) {}

    public function salaryOn(Employee $employee, CarbonImmutable $date): ?Salary
    {
        return Salary::query()->where('employee_id', $employee->id)->where('effective_from', '<=', $date->toDateString())->orderByDesc('effective_from')->orderByDesc('id')->first();
    }

    public function setSalary(Employee $employee, string $gross, string $from, string $method, ?string $note): Salary
    {
        if (! in_array($method, ['bank', 'cash', 'both'], true)) {
            throw ValidationException::withMessages(['pay_method' => 'Choose bank, cash or both.']);
        }

        return Salary::create(['employee_id' => $employee->id, 'gross' => $gross, 'effective_from' => $from, 'pay_method' => $method, 'note' => $note]);
    }

    /**
     * Work out (or re-work, while still a draft) every payslip for a month.
     *
     * @return array{run: PayrollRun, skipped: array<int, string>, warnings: array<int, string>}
     */
    public function generate(string $period, Admin $by, bool $festivalBonus = false): array
    {
        if (preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $period) !== 1) {
            throw ValidationException::withMessages(['period' => 'Use a month like 2026-11.']);
        }

        $month = CarbonImmutable::parse("{$period}-01")->startOfDay();

        if ($month->copy()->endOfMonth()->toDateString() >= app(AttendanceClock::class)->today()) {
            throw ValidationException::withMessages(['period' => 'Payroll runs after the month has ended.']);
        }

        return DB::connection('admin')->transaction(function () use ($period, $by, $month, $festivalBonus): array {
            // One working-out of a month at a time (two at once would both try to write the same payslips).
            DB::connection('admin')->select('select pg_advisory_xact_lock(hashtext(?))', ["payroll:{$period}"]);
            $run = PayrollRun::query()->where('period', $period)->lockForUpdate()->first();

            if ($run !== null && $run->status !== 'draft') {
                throw ValidationException::withMessages(['period' => 'This month is already approved or paid.']);
            }

            if ($run !== null) {
                $this->assertEditable($run);
            }

            $run ??= PayrollRun::create(['period' => $period, 'created_by_name' => $by->name]);
            $run->update(['festival_bonus' => $festivalBonus]);
            // What a reopened month had already taken from advances when it was paid (read before the slips are replaced).
            $paidBefore = [];

            foreach ($run->payslips()->get() as $slip) {
                foreach ($slip->lines as $line) {
                    if (isset($line['advance_id']) && ($line['paid_before'] ?? false)) {
                        $paidBefore[$line['advance_id']] = ltrim($line['amount'], '-');
                    }
                }
            }

            $run->payslips()->delete();
            $skipped = [];
            $warnings = [];

            $employees = Employee::query()->with('employmentType')->where('joined_on', '<=', $month->copy()->endOfMonth()->toDateString())->get();
            // Everything a payslip needs is read once for all people, not once per person (600 people were 5,000+ queries).
            $this->preload = $this->preloadFor($employees, $month, $run->id, $paidBefore);

            foreach ($employees as $employee) {
                $end = $this->lastDay($employee, $month);

                if ($end === null) {
                    continue;
                }

                $salary = $this->preload['salaries'][$employee->id] ?? null;

                if ($salary === null) {
                    $skipped[$employee->id] = "{$employee->full_name}: no salary set";

                    continue;
                }

                $run->payslips()->create($this->payslip($employee, $salary, $month, $end, $festivalBonus, $run->id, $warnings));
            }

            $this->preload = null;

            return ['run' => $run, 'skipped' => array_values($skipped), 'warnings' => $warnings];
        });
    }

    /** What generate() has read for everyone at once; null outside a run. */
    private ?array $preload = null;

    /**
     * @param  Collection<int, Employee>  $employees
     * @param  array<int, string>  $paidBefore
     * @return array<string, mixed>
     */
    private function preloadFor($employees, CarbonImmutable $month, int $runId, array $paidBefore): array
    {
        $ids = $employees->pluck('id')->all();
        $last = $month->copy()->endOfMonth();
        $salaries = [];

        // Newest salary on or before the month's last day, per person (same order as salaryOn()).
        foreach (Salary::query()->whereIn('employee_id', $ids)->where('effective_from', '<=', $last->toDateString())->orderByDesc('effective_from')->orderByDesc('id')->get() as $salary) {
            $salaries[$salary->employee_id] ??= $salary;
        }

        $claims = DB::connection('admin')->table('optional_holiday_claims')->whereIn('employee_id', $ids)->get(['employee_id', 'company_holiday_id'])->groupBy('employee_id')->map(fn ($c) => $c->pluck('company_holiday_id')->all())->all();
        $former = Offboarding::query()->whereIn('employee_id', $employees->where('status', 'former')->pluck('id'))->where('status', 'completed')->orderBy('id')->get()->keyBy('employee_id');

        return [
            'salaries' => $salaries,
            'records' => AttendanceRecord::query()->whereIn('employee_id', $ids)->whereBetween('work_date', [$month, $last])->get()->groupBy('employee_id'),
            'holidays' => CompanyHoliday::query()->whereBetween('holiday_on', [$month, $last])->get(),
            'claims' => $claims,
            'leaves' => LeaveRequest::query()->whereIn('employee_id', $ids)->whereIn('status', ['approved', 'cancel_requested'])->where('from_date', '<=', $last->toDateString())->where('to_date', '>=', $month->toDateString())->get()->groupBy('employee_id'),
            'items' => PayItem::query()->whereIn('employee_id', $ids)->where('is_active', true)->get()->groupBy('employee_id'),
            'adjustments' => PayrollAdjustment::query()->where('payroll_run_id', $runId)->whereIn('employee_id', $ids)->orderBy('id')->get()->groupBy('employee_id'),
            // A stopped advance stays only where the money had already been taken before the month was reopened.
            'advances' => SalaryAdvance::query()->whereIn('employee_id', $ids)->where(fn ($q) => $q->where('status', 'active')->orWhereIn('id', array_keys($paidBefore)))->orderBy('id')->get()->groupBy('employee_id'),
            'paid_before' => $paidBefore,
            'reserved' => $this->reservedByOtherRuns($ids, $runId),
            'former' => $former,
        ];
    }

    /**
     * Advance money that other months, worked out but not yet paid, are already going to take.
     *
     * @param  array<int, int>  $employeeIds
     * @return array<int, BigDecimal> advance id => amount
     */
    private function reservedByOtherRuns(array $employeeIds, int $runId): array
    {
        $reserved = [];
        $unpaid = PayrollRun::query()->where('status', '!=', 'paid')->where('id', '!=', $runId)->select('id');

        foreach (Payslip::query()->whereIn('payroll_run_id', $unpaid)->whereIn('employee_id', $employeeIds)->get(['id', 'lines']) as $slip) {
            foreach ($slip->lines as $line) {
                if (isset($line['advance_id'])) {
                    $reserved[$line['advance_id']] = ($reserved[$line['advance_id']] ?? BigDecimal::zero())->plus(ltrim($line['amount'], '-'));
                }
            }
        }

        return $reserved;
    }

    /**
     * Take no more instalments from an advance (entered by mistake, or settled another way). Payrolls still being
     * worked on are worked out again without it; one already sent for approval or approved has to be finished first.
     */
    public function stopAdvance(SalaryAdvance $advance, Admin $by): void
    {
        DB::connection('admin')->transaction(function () use ($advance, $by): void {
            $advance = SalaryAdvance::query()->lockForUpdate()->findOrFail($advance->id);

            if ($advance->status !== 'active') {
                throw ValidationException::withMessages(['advance' => 'Only an advance that is still being repaid can be stopped.']);
            }

            $affected = PayrollRun::query()->where('status', '!=', 'paid')->with('payslips')->orderBy('period')->get()
                ->filter(fn (PayrollRun $run): bool => $run->payslips->contains(fn (Payslip $slip): bool => in_array($advance->id, array_column($slip->lines, 'advance_id'), true)));

            foreach ($affected as $run) {
                if ($run->status !== 'draft' || ($run->approval_request_id !== null && ApprovalRequest::on('admin')->find($run->approval_request_id)?->status === ApprovalRequest::PENDING)) {
                    throw ValidationException::withMessages(['advance' => "The {$run->period} payroll already includes this advance and is waiting for approval or payment. Finish or send back that payroll first."]);
                }
            }

            $advance->update(['status' => 'stopped']);

            foreach ($affected as $run) {
                $this->generate($run->period, $by, (bool) $run->getAttribute('festival_bonus'));
            }
        });
    }

    /**
     * A run that is waiting for a Super Admin's decision, or already decided, must not change under the approver's
     * eyes: send it back (reject it) first.
     */
    public function assertEditable(PayrollRun $run): void
    {
        if ($run->status !== 'draft') {
            throw ValidationException::withMessages(['run' => 'This payroll is already approved or paid.']);
        }

        if ($run->approval_request_id !== null && ApprovalRequest::on('admin')->find($run->approval_request_id)?->status === ApprovalRequest::PENDING) {
            throw ValidationException::withMessages(['run' => 'This payroll is waiting for approval and cannot be changed. Ask the approver to send it back first.']);
        }
    }

    /**
     * Last paid day in this month, or null if the person was not employed in it.
     */
    private function lastDay(Employee $employee, CarbonImmutable $month): ?CarbonImmutable
    {
        $end = $month->copy()->endOfMonth()->startOfDay();

        if ($employee->status === 'former') {
            $left = ($this->preload !== null ? ($this->preload['former'][$employee->id] ?? null) : Offboarding::query()->where('employee_id', $employee->id)->where('status', 'completed')->latest('id')->first())?->last_working_day;

            if ($left === null || $left->lt($month)) {
                return null;
            }

            $end = $left->lt($end) ? CarbonImmutable::parse($left)->startOfDay() : $end;
        }

        return $end->lt($employee->joined_on) ? null : $end;
    }

    /**
     * @return array<string, mixed>
     */
    private function payslip(Employee $employee, Salary $salary, CarbonImmutable $month, CarbonImmutable $end, bool $festivalBonus, int $runId, array &$warnings): array
    {
        $daysInMonth = $month->daysInMonth;
        $start = $employee->joined_on->gt($month) ? CarbonImmutable::parse($employee->joined_on)->startOfDay() : $month;
        $employed = (int) $start->diffInDays($end) + 1;
        $perDay = BigDecimal::of($salary->gross)->dividedBy($daysInMonth, 10, RoundingMode::HalfUp);
        $earned = $perDay->multipliedBy($employed)->toScale(2, RoundingMode::HalfUp);
        $absent = $this->unpaidDays($employee, $start, $end);
        $cut = $perDay->multipliedBy((string) $absent)->toScale(2, RoundingMode::HalfUp);
        $lines = [['label' => $employed === $daysInMonth ? 'Gross salary' : "Gross salary for {$employed} of {$daysInMonth} days", 'amount' => (string) $earned]];
        $allow = BigDecimal::zero();
        $deduct = BigDecimal::zero();

        if ($absent > 0) {
            $lines[] = ['label' => "Unpaid days: absence, half days, lateness ({$absent})", 'amount' => '-'.$cut];
        }

        foreach ($this->preload !== null ? ($this->preload['items'][$employee->id] ?? []) : PayItem::query()->where('employee_id', $employee->id)->where('is_active', true)->get() as $item) {
            $amount = BigDecimal::of($item->amount);

            if ($item->kind === 'allowance') {
                $allow = $allow->plus($amount);
                $lines[] = ['label' => $item->name, 'amount' => (string) $amount->toScale(2)];
            } else {
                $deduct = $deduct->plus($amount);
                $lines[] = ['label' => $item->name, 'amount' => '-'.$amount->toScale(2)];
            }
        }

        // Festival bonus (PAY-02): a share of the salary after some months of service.
        // Both numbers come from the person's employment type (ORG-20); 50% after 12 months is the usual.
        $percent = (int) ($employee->employmentType->getAttribute('festival_bonus_percent') ?? 50);
        $afterMonths = (int) ($employee->employmentType->getAttribute('festival_bonus_after_months') ?? 12);

        if ($festivalBonus && $percent > 0 && $employee->joined_on->addMonths($afterMonths)->lte($end)) {
            $bonus = BigDecimal::of($salary->gross)->multipliedBy($percent)->dividedBy(100, 2, RoundingMode::HalfUp);
            $allow = $allow->plus($bonus);
            $lines[] = ['label' => "Festival bonus ({$percent}% of salary)", 'amount' => (string) $bonus->toScale(2)];
        }

        // Days worked on an off day or holiday, paid as the admin set (ATT-13). 0 = only recorded.
        $offPercent = AgencySettings::int('attendance.off_day_pay_percent');

        if ($offPercent > 0) {
            $worked = $this->preload !== null
                ? collect($this->preload['records'][$employee->id] ?? [])->filter(fn (AttendanceRecord $r): bool => $r->is_off_day && $r->work_date->betweenIncluded($month, $end))->count()
                : AttendanceRecord::query()->where('employee_id', $employee->id)->where('is_off_day', true)->whereBetween('work_date', [$month, $end])->count();

            if ($worked > 0) {
                $perDay = BigDecimal::of($salary->gross)->dividedBy($daysInMonth, 4, RoundingMode::HalfUp);
                $extra = $perDay->multipliedBy($worked)->multipliedBy($offPercent)->dividedBy(100, 2, RoundingMode::HalfUp);
                $allow = $allow->plus($extra);
                $lines[] = ['label' => "Worked {$worked} off day(s) at {$offPercent}%", 'amount' => (string) $extra->toScale(2)];
            }
        }

        // One-off changes an admin made for this month.
        foreach ($this->preload !== null ? ($this->preload['adjustments'][$employee->id] ?? []) : PayrollAdjustment::query()->where('payroll_run_id', $runId)->where('employee_id', $employee->id)->orderBy('id')->get() as $change) {
            $amount = BigDecimal::of($change->amount);
            $amount->isNegative() ? $deduct = $deduct->plus($amount->negated()) : $allow = $allow->plus($amount);
            $lines[] = ['label' => $change->label, 'amount' => (string) $amount->toScale(2)];
        }

        // Advances come back in instalments, never more than what is still owed and never more than there is left to pay:
        // an instalment that does not fit waits for next month (the advance balance only falls by what is really taken).
        $net = $earned->minus($cut)->plus($allow)->minus($deduct);

        if ($net->isNegative()) {
            $warnings[] = "{$employee->full_name}: deductions are more than the pay, so the net is 0.";
        }

        foreach ($this->preload !== null ? ($this->preload['advances'][$employee->id] ?? []) : SalaryAdvance::query()->where('employee_id', $employee->id)->where('status', 'active')->get() as $advance) {
            // Another unpaid month may already be taking part of what is left, so only the rest can be taken here.
            $open = BigDecimal::of($advance->remaining)->minus($this->preload['reserved'][$advance->id] ?? BigDecimal::zero());
            $paidBefore = $this->preload['paid_before'][$advance->id] ?? null;
            // A stopped advance keeps exactly what was taken when the month was paid.
            $due = BigDecimal::of($advance->status === 'stopped' ? $paidBefore : $advance->installment);
            $due = $due->isGreaterThan($open) ? $open : $due;

            if (! $due->isPositive()) {
                continue;
            }

            $room = $net->isPositive() ? $net : BigDecimal::zero();
            $take = $due->isGreaterThan($room) ? $room : $due;

            if ($take->isLessThan($due)) {
                $warnings[] = "{$employee->full_name}: an advance instalment of {$due->toScale(2)} was not fully taken (only {$take->toScale(2)} fits).";
            }

            if ($take->isZero()) {
                continue;
            }

            $deduct = $deduct->plus($take);
            $net = $net->minus($take);
            $lines[] = ['label' => 'Advance repayment', 'amount' => '-'.$take->toScale(2), 'advance_id' => $advance->id] + ($paidBefore === null ? [] : ['paid_before' => true]);
        }

        return [
            'employee_id' => $employee->id,
            'gross' => $salary->gross,
            'days_in_month' => $daysInMonth,
            'days_employed' => $employed,
            'unpaid_absence_days' => $absent,
            'absence_deduction' => (string) $cut,
            'allowances' => (string) $allow->toScale(2),
            'deductions' => (string) $deduct->toScale(2),
            'net' => (string) ($net->isNegative() ? BigDecimal::zero()->toScale(2) : $net->toScale(2)),
            'pay_method' => $salary->pay_method,
            'lines' => $lines,
        ];
    }

    /**
     * Working days with no attendance and no approved leave (half-day leave covers half).
     */
    private function unpaidDays(Employee $employee, CarbonImmutable $start, CarbonImmutable $end): float
    {
        $settings = AttendanceSetting::current();
        $offDays = $employee->offDays();
        $lates = 0;

        if ($this->preload !== null) {
            // (the same rules as the queries below, applied to what generate() read once for everyone)
            $records = collect($this->preload['records'][$employee->id] ?? [])->filter(fn (AttendanceRecord $r): bool => $r->work_date->betweenIncluded($start, $end))->keyBy(fn (AttendanceRecord $r): string => $r->work_date->toDateString());
            $claimed = $this->preload['claims'][$employee->id] ?? [];
            $holidays = $this->preload['holidays']->filter(fn (CompanyHoliday $h): bool => $h->holiday_on->betweenIncluded($start, $end) && (! $h->is_optional || in_array($h->id, $claimed, true)))->map(fn (CompanyHoliday $h): string => $h->holiday_on->toDateString())->values()->all();
            $leaves = collect($this->preload['leaves'][$employee->id] ?? [])->filter(fn (LeaveRequest $l): bool => $l->from_date->lte($end) && $l->to_date->gte($start))->values();
        } else {
            $records = AttendanceRecord::query()->where('employee_id', $employee->id)->whereBetween('work_date', [$start, $end])->get()->keyBy(fn (AttendanceRecord $r): string => $r->work_date->toDateString());
            $holidays = CompanyHoliday::query()->whereBetween('holiday_on', [$start, $end])
                ->where(fn ($q) => $q->where('is_optional', false)->orWhereIn('id', DB::connection('admin')->table('optional_holiday_claims')->where('employee_id', $employee->id)->select('company_holiday_id')))
                ->pluck('holiday_on')->map(fn ($d) => $d->toDateString())->all();
            $leaves = LeaveRequest::query()->where('employee_id', $employee->id)->whereIn('status', ['approved', 'cancel_requested'])
                ->where('from_date', '<=', $end->toDateString())->where('to_date', '>=', $start->toDateString())->get();
        }

        $absent = 0.0;
        $today = app(AttendanceClock::class)->today();

        for ($day = $start; $day->lte($end); $day = $day->addDay()) {
            $date = $day->toDateString();

            if ($date > $today || in_array($day->dayOfWeek, $offDays, true) || in_array($date, $holidays, true)) {
                continue;
            }

            $cover = $leaves->first(fn (LeaveRequest $l): bool => $day->betweenIncluded($l->from_date, $l->to_date));
            $record = $records->get($date);

            if ($record !== null) {
                // Arriving after the half-day time costs half a day, unless half-day leave covers it.
                $arrived = $record->started_at->timezone(AttendanceClock::TIMEZONE)->format('H:i');

                if ($settings->half_day_after !== null && $arrived > $settings->half_day_after) {
                    $absent += $cover === null ? 0.5 : 0.0;
                } elseif ($record->late_minutes > 0 && $cover === null) {
                    $lates++;
                }

                continue;
            }

            // Hourly leave excuses only its share of the day (its `days` are the fraction), the rest of the day is absence.
            $absent += $cover === null ? 1.0 : ($cover->half_day ? 0.5 : ($cover->getAttribute('hours') !== null ? max(0.0, 1.0 - (float) $cover->days) : 0.0));
        }

        // So many late arrivals cost one day's pay, if the admin set that rule.
        if ($settings->lates_per_deducted_day > 0) {
            $absent += intdiv($lates, $settings->lates_per_deducted_day);
        }

        return $absent;
    }

    public function requestApproval(PayrollRun $run, Admin $by): PayrollRun
    {
        return DB::connection('admin')->transaction(fn (): PayrollRun => $this->sendForApproval(PayrollRun::query()->lockForUpdate()->findOrFail($run->id), $by));
    }

    private function sendForApproval(PayrollRun $run, Admin $by): PayrollRun
    {
        if ($run->status !== 'draft' || $run->approval_request_id !== null && ApprovalRequest::on('admin')->find($run->approval_request_id)?->status === ApprovalRequest::PENDING) {
            throw ValidationException::withMessages(['run' => 'This payroll is not ready to send for approval.']);
        }

        if (! $run->payslips()->exists()) {
            throw ValidationException::withMessages(['run' => 'There are no payslips in this run.']);
        }

        $approval = $this->approvals->request($run, 'payroll', $by, ['super_admin'], "Payroll {$run->period}");
        $run->update(['approval_request_id' => $approval->id]);

        return $run;
    }

    public function decide(PayrollRun $run, bool $approve, ?string $comment, Admin $by): PayrollRun
    {
        return DB::connection('admin')->transaction(function () use ($run, $approve, $comment, $by): PayrollRun {
            $run = PayrollRun::query()->lockForUpdate()->findOrFail($run->id);
            $approval = ApprovalRequest::on('admin')->find($run->approval_request_id);
            $step = $approval?->steps()->where('status', 'pending')->first();

            if ($run->status !== 'draft' || $approval === null || $step === null || ! $this->approvals->canDecide($approval, $step, $by)) {
                throw ValidationException::withMessages(['run' => 'You cannot decide this payroll.']);
            }

            $approve ? $this->approvals->approve($approval, $by, $comment) : $this->approvals->reject($approval, $by, $comment);

            if ($approve && $approval->refresh()->status === ApprovalRequest::APPROVED) {
                $run->update(['status' => 'approved']);
            }

            return $run;
        });
    }

    public function mayDecide(PayrollRun $run, Admin $admin): bool
    {
        $approval = $run->status === 'draft' && $run->approval_request_id !== null ? ApprovalRequest::on('admin')->find($run->approval_request_id) : null;
        $step = $approval?->steps()->where('status', 'pending')->first();

        return $approval !== null && $step !== null && $this->approvals->canDecide($approval, $step, $admin);
    }

    /**
     * Correcting a paid month (PAY-12): ask first, a Super Admin approves, and
     * only then does the run go back to draft.
     */
    public function requestReopen(PayrollRun $run, string $reason, Admin $by): PayrollRun
    {
        if ($run->status !== 'paid') {
            throw ValidationException::withMessages(['run' => 'Only a paid payroll needs reopening.']);
        }

        if ($this->pendingReopen($run) !== null) {
            throw ValidationException::withMessages(['run' => 'A request to reopen is already waiting.']);
        }

        $approval = $this->approvals->request($run, 'payroll_reopen', $by, ['super_admin'], "Reopen payroll {$run->period}: {$reason}");
        $run->update(['reopen_approval_request_id' => $approval->id]);

        return $run;
    }

    public function decideReopen(PayrollRun $run, bool $approve, Admin $by): PayrollRun
    {
        $approval = $this->pendingReopen($run);
        $step = $approval?->steps()->where('status', 'pending')->first();

        if ($approval === null || $step === null || ! $this->approvals->canDecide($approval, $step, $by)) {
            throw ValidationException::withMessages(['run' => 'You cannot decide this request.']);
        }

        $approve ? $this->approvals->approve($approval, $by) : $this->approvals->reject($approval, $by);

        if ($approve && $approval->refresh()->status === ApprovalRequest::APPROVED) {
            DB::connection('admin')->transaction(function () use ($run): void {
                // Give back what this run had taken off any advance, so re-working it cannot take it twice.
                foreach ($run->payslips as $slip) {
                    $lines = $slip->lines;

                    foreach ($lines as $i => $line) {
                        $advance = isset($line['advance_id']) ? SalaryAdvance::query()->lockForUpdate()->find($line['advance_id']) : null;

                        if ($advance === null) {
                            continue;
                        }

                        $advance->update([
                            'remaining' => (string) BigDecimal::of($advance->remaining)->plus(ltrim($line['amount'], '-'))->toScale(2),
                            'status' => $advance->status === 'stopped' ? 'stopped' : 'active',
                        ]);
                        $lines[$i]['paid_before'] = true;
                    }

                    $slip->update(['lines' => $lines]);
                }

                $run->update(['status' => 'draft', 'paid_at' => null, 'approval_request_id' => null]);
            });
        }

        return $run;
    }

    public function pendingReopen(PayrollRun $run): ?ApprovalRequest
    {
        $approval = $run->reopen_approval_request_id === null ? null : ApprovalRequest::on('admin')->find($run->reopen_approval_request_id);

        return $approval?->status === ApprovalRequest::PENDING ? $approval : null;
    }

    public function mayDecideReopen(PayrollRun $run, Admin $admin): bool
    {
        $approval = $this->pendingReopen($run);
        $step = $approval?->steps()->where('status', 'pending')->first();

        return $approval !== null && $step !== null && $this->approvals->canDecide($approval, $step, $admin);
    }

    public function markPaid(PayrollRun $run): PayrollRun
    {
        DB::connection('admin')->transaction(function () use (&$run): void {
            // Locked and checked again inside: two clicks cannot both pass and take every instalment twice.
            $run = PayrollRun::query()->lockForUpdate()->findOrFail($run->id);

            if ($run->status !== 'approved') {
                throw ValidationException::withMessages(['run' => 'Only an approved payroll can be marked as paid.']);
            }

            foreach ($run->payslips as $slip) {
                foreach ($slip->lines as $line) {
                    if (! isset($line['advance_id'])) {
                        continue;
                    }

                    $advance = SalaryAdvance::query()->lockForUpdate()->find($line['advance_id']);
                    $left = max(BigDecimal::zero(), BigDecimal::of($advance->remaining)->minus(ltrim($line['amount'], '-')));
                    $status = $advance->status === 'stopped' ? 'stopped' : ($left->isZero() ? 'settled' : 'active');
                    $advance->update(['remaining' => (string) $left->toScale(2), 'status' => $status]);
                }
            }

            $run->update(['status' => 'paid', 'paid_at' => now()]);
        });

        return $run;
    }
}
