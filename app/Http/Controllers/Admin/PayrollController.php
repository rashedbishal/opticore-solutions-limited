<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\SendPayslipPdf;
use App\Models\Employee;
use App\Models\PayItem;
use App\Models\PayrollAdjustment;
use App\Models\PayrollRun;
use App\Models\Payslip;
use App\Models\Salary;
use App\Models\SalaryAdvance;
use App\Support\Attendance\AttendanceClock;
use App\Support\Audit\SensitiveView;
use App\Support\Orders\OrderNotifications;
use App\Support\Payroll\Payroll;
use App\Support\SpreadsheetSafe;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Salaries and payroll runs. Gated by the `payroll` permission key, which
 * should only go to HR and Super Admins (HR-12).
 */
class PayrollController extends Controller
{
    public function __construct(private readonly Payroll $payroll) {}

    public function index(): Response
    {
        $employees = Employee::query()->whereIn('status', ['active', 'offboarding'])->orderBy('full_name')->get();
        // Someone who has left can still have an advance or an item, so names come from everyone.
        $names = Employee::withTrashed()->pluck('full_name', 'id');
        // Each person's salary today, from one query (the latest one that has started).
        $salaries = Salary::query()->whereIn('employee_id', $employees->pluck('id'))->where('effective_from', '<=', app(AttendanceClock::class)->today())
            ->orderByDesc('effective_from')->orderByDesc('id')->get()->unique('employee_id')->keyBy('employee_id');

        return Inertia::render('Admin/Payroll/Index', [
            'employees' => $employees->map(function (Employee $e) use ($salaries): array {
                $salary = $salaries->get($e->id);

                return ['id' => $e->id, 'bank_name' => $e->bank_name, 'has_account' => $e->bank_account_number !== null, 'name' => $e->full_name, 'gross' => $salary?->gross, 'since' => $salary?->effective_from->toDateString(), 'pay_method' => $salary?->pay_method];
            })->all(),
            'items' => PayItem::query()->orderBy('employee_id')->get()->map(fn (PayItem $i): array => [
                'id' => $i->id,
                'employee' => $names[$i->employee_id] ?? '?',
                'name' => $i->name,
                'kind' => $i->kind,
                'amount' => $i->amount,
                'is_active' => $i->is_active,
            ])->all(),
            // Every advance still being repaid (so it can always be stopped), then the latest 50 finished ones.
            'advances' => SalaryAdvance::query()->where('status', 'active')->orderByDesc('id')->get()
                ->concat(SalaryAdvance::query()->where('status', '!=', 'active')->orderByDesc('id')->limit(50)->get())->map(fn (SalaryAdvance $a): array => [
                    'id' => $a->id,
                    'employee' => $names[$a->employee_id] ?? '?',
                    'amount' => $a->amount,
                    'installment' => $a->installment,
                    'remaining' => $a->remaining,
                    'status' => $a->status,
                ])->all(),
            'runs' => PayrollRun::query()->withCount('payslips')->orderByDesc('period')->get(['id', 'period', 'status'])->map(fn (PayrollRun $r): array => [
                'id' => $r->id,
                'period' => $r->period,
                'status' => $r->status,
                'count' => $r->payslips_count,
            ])->all(),
            'suggested_period' => now(AttendanceClock::TIMEZONE)->subMonthNoOverflow()->format('Y-m'),
        ]);
    }

    public function setSalary(Request $request, Employee $employee): RedirectResponse
    {
        if ($refused = $this->refuseOwnPay($request, $employee->id)) {
            return $refused;
        }

        $validated = $request->validate([
            'gross' => ['required', 'numeric', 'min:0', 'max:100000000'],
            'effective_from' => ['required', 'date'],
            'pay_method' => ['required', 'in:bank,cash,both'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $this->payroll->setSalary($employee, (string) $validated['gross'], $validated['effective_from'], $validated['pay_method'], $validated['note'] ?? null);

        return back()->with('success', 'Salary saved. The old amount stays in the history.');
    }

    public function storeItem(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'integer', 'exists:admin.employees,id'],
            'name' => ['required', 'string', 'max:120'],
            'kind' => ['required', 'in:allowance,deduction'],
            'amount' => ['required', 'numeric', 'min:0', 'max:100000000'],
        ]);

        if ($refused = $this->refuseOwnPay($request, (int) $validated['employee_id'])) {
            return $refused;
        }

        PayItem::create($validated);

        return back()->with('success', 'Added.');
    }

    public function storeAdvance(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'integer', 'exists:admin.employees,id'],
            'amount' => ['required', 'numeric', 'min:1', 'max:100000000'],
            'installment' => ['required', 'numeric', 'min:1', 'lte:amount'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        if ($refused = $this->refuseOwnPay($request, (int) $validated['employee_id'])) {
            return $refused;
        }

        SalaryAdvance::create($validated + ['remaining' => $validated['amount']]);

        return back()->with('success', 'Advance recorded. It is taken back in monthly instalments.');
    }

    public function stopAdvance(Request $request, SalaryAdvance $advance): RedirectResponse
    {
        if ($refused = $this->refuseOwnPay($request, $advance->employee_id)) {
            return $refused;
        }

        $this->payroll->stopAdvance($advance, $request->user('admin'));

        return back()->with('success', 'Stopped. No more instalments will be taken for this advance.');
    }

    public function setBank(Request $request, Employee $employee): RedirectResponse
    {
        if ($refused = $this->refuseOwnPay($request, $employee->id)) {
            return $refused;
        }

        $employee->update($request->validate(['bank_name' => ['nullable', 'string', 'max:120'], 'bank_account_number' => ['nullable', 'string', 'max:60']]));

        return back()->with('success', 'Bank details saved.');
    }

    public function bankList(PayrollRun $run): StreamedResponse
    {
        abort_unless(in_array($run->status, ['approved', 'paid'], true), 404);

        return response()->streamDownload(function () use ($run): void {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Employee', 'Bank', 'Account number', 'Net pay (BDT)']);

            foreach ($run->payslips->where('pay_method', '!=', 'cash') as $slip) {
                fputcsv($out, [SpreadsheetSafe::text($slip->employee->full_name), SpreadsheetSafe::text($slip->employee->bank_name), SpreadsheetSafe::text($slip->employee->bank_account_number), $slip->net]);
            }

            fclose($out);
        }, "bank-list-{$run->period}.csv", ['Content-Type' => 'text/csv']);
    }

    public function toggleItem(Request $request, PayItem $item): RedirectResponse
    {
        if ($refused = $this->refuseOwnPay($request, $item->employee_id)) {
            return $refused;
        }

        $item->update(['is_active' => ! $item->is_active]);

        return back();
    }

    public function generate(Request $request): RedirectResponse
    {
        $validated = $request->validate(['period' => ['required', 'string'], 'festival_bonus' => ['boolean']]);
        $result = $this->payroll->generate($validated['period'], $request->user('admin'), (bool) ($validated['festival_bonus'] ?? false));

        return redirect()->route('admin.payroll.show', $result['run']->id)->with('success', 'Payslips worked out.'.($result['skipped'] === [] ? '' : ' Skipped: '.implode('; ', $result['skipped']).'.').($result['warnings'] === [] ? '' : ' Check: '.implode(' ', $result['warnings'])));
    }

    public function show(Request $request, PayrollRun $run): Response
    {
        $run->load('payslips');
        SensitiveView::record($run);

        return Inertia::render('Admin/Payroll/Run', [
            'run' => [
                'id' => $run->id,
                'period' => $run->period,
                'status' => $run->status,
                'can_decide' => $this->payroll->mayDecide($run, $request->user('admin')),
                'awaiting' => $run->status === 'draft' && $run->approval_request_id !== null,
                'reopen_waiting' => $this->payroll->pendingReopen($run) !== null,
                'can_decide_reopen' => $this->payroll->mayDecideReopen($run, $request->user('admin')),
            ],
            'payslips' => $run->payslips->map(fn (Payslip $p): array => [
                'id' => $p->id,
                'employee' => $p->employee->full_name,
                'gross' => $p->gross,
                'absent' => (string) (float) $p->unpaid_absence_days,
                'net' => $p->net,
                'pay_method' => $p->pay_method,
                'cash_paid' => $p->getAttribute('cash_paid_at') !== null,
                'lines' => $p->lines,
            ])->sortBy('employee')->values()->all(),
            'totals' => ['net' => (string) $run->payslips->sum('net'), 'bank' => (string) $run->payslips->where('pay_method', '!=', 'cash')->sum('net'), 'cash' => (string) $run->payslips->where('pay_method', 'cash')->sum('net')],
        ]);
    }

    public function cashPaid(PayrollRun $run, Payslip $payslip): RedirectResponse
    {
        abort_unless($payslip->payroll_run_id === $run->id && $run->status === 'paid' && $payslip->pay_method !== 'bank', 404);

        $payslip->forceFill(['cash_paid_at' => $payslip->getAttribute('cash_paid_at') === null ? now() : null])->save();

        return back();
    }

    /**
     * Add a one-off to someone's pay for this month, then work the month out again.
     */
    public function adjust(Request $request, PayrollRun $run, Payslip $payslip): RedirectResponse
    {
        if ($refused = $this->refuseOwnPay($request, $payslip->employee_id)) {
            return $refused;
        }

        abort_unless($payslip->payroll_run_id === $run->id && $run->status === 'draft', 404);
        $this->payroll->assertEditable($run);

        $validated = $request->validate(['label' => ['required', 'string', 'max:120'], 'amount' => ['required', 'numeric', 'not_in:0', 'between:-10000000,10000000']]);

        PayrollAdjustment::create($validated + ['payroll_run_id' => $run->id, 'employee_id' => $payslip->employee_id, 'added_by_name' => $request->user('admin')->name]);

        $result = $this->payroll->generate($run->period, $request->user('admin'), (bool) $run->getAttribute('festival_bonus'));

        return back()->with('success', 'Added, and the payslips were worked out again.'.($result['warnings'] === [] ? '' : ' Check: '.implode(' ', $result['warnings'])));
    }

    public function requestApproval(Request $request, PayrollRun $run): RedirectResponse
    {
        $this->payroll->requestApproval($run, $request->user('admin'));

        return back()->with('success', 'Sent to a Super Admin for approval.');
    }

    public function decide(Request $request, PayrollRun $run): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'comment' => ['nullable', 'string', 'max:255']]);

        $this->payroll->decide($run, (bool) $validated['approve'], $validated['comment'] ?? null, $request->user('admin'));

        return back()->with('success', 'Done.');
    }

    public function requestReopen(Request $request, PayrollRun $run): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'max:255']]);

        $this->payroll->requestReopen($run, $validated['reason'], $request->user('admin'));

        return back()->with('success', 'Sent to a Super Admin.');
    }

    public function decideReopen(Request $request, PayrollRun $run): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean']]);

        $this->payroll->decideReopen($run, (bool) $validated['approve'], $request->user('admin'));

        return back()->with('success', $validated['approve'] ? 'Reopened. Work out the payslips again from the Payroll page.' : 'Rejected. The payroll stays paid.');
    }

    public function markPaid(PayrollRun $run, OrderNotifications $notifications): RedirectResponse
    {
        $this->payroll->markPaid($run);

        // No figures in the email: only that it is there to read.
        foreach ($run->payslips()->with('employee.account')->get() as $slip) {
            $account = $slip->employee->account;

            if ($account !== null) {
                $notifications->toStaff($account, "Your payslip for {$run->period} is ready", 'Payslip ready', ['Open the staff portal to see it.'], 'See my payslips', route('staff.payslips'));
                SendPayslipPdf::dispatch($slip->id);
            }
        }

        return back()->with('success', 'Marked as paid. Employees can now see their payslips.');
    }

    /**
     * Nobody changes their own pay or the account it is paid into: another person with payroll access does it. The
     * mother admin has nobody above, so may.
     */
    private function refuseOwnPay(Request $request, int $employeeId): ?RedirectResponse
    {
        $admin = $request->user('admin');

        if ($admin->isMotherAdmin() || ! Employee::query()->whereKey($employeeId)->where('admin_id', $admin->getKey())->exists()) {
            return null;
        }

        return back()->with('error', 'You cannot change your own pay or bank details. Ask someone else with payroll access, or the mother admin.');
    }
}
