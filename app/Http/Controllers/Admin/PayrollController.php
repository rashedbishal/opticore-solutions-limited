<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\PayItem;
use App\Models\PayrollRun;
use App\Models\Payslip;
use App\Support\Payroll\Payroll;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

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
        $names = $employees->pluck('full_name', 'id');

        return Inertia::render('Admin/Payroll/Index', [
            'employees' => $employees->map(function (Employee $e): array {
                $salary = $this->payroll->salaryOn($e, CarbonImmutable::now());

                return ['id' => $e->id, 'name' => $e->full_name, 'gross' => $salary?->gross, 'since' => $salary?->effective_from->toDateString(), 'pay_method' => $salary?->pay_method];
            })->all(),
            'items' => PayItem::query()->orderBy('employee_id')->get()->map(fn (PayItem $i): array => [
                'id' => $i->id,
                'employee' => $names[$i->employee_id] ?? '?',
                'name' => $i->name,
                'kind' => $i->kind,
                'amount' => $i->amount,
                'is_active' => $i->is_active,
            ])->all(),
            'runs' => PayrollRun::query()->withCount('payslips')->orderByDesc('period')->get(['id', 'period', 'status'])->map(fn (PayrollRun $r): array => [
                'id' => $r->id,
                'period' => $r->period,
                'status' => $r->status,
                'count' => $r->payslips_count,
            ])->all(),
            'suggested_period' => now()->subMonth()->format('Y-m'),
        ]);
    }

    public function setSalary(Request $request, Employee $employee): RedirectResponse
    {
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
        PayItem::create($request->validate([
            'employee_id' => ['required', 'integer', 'exists:admin.employees,id'],
            'name' => ['required', 'string', 'max:120'],
            'kind' => ['required', 'in:allowance,deduction'],
            'amount' => ['required', 'numeric', 'min:0', 'max:100000000'],
        ]));

        return back()->with('success', 'Added.');
    }

    public function toggleItem(PayItem $item): RedirectResponse
    {
        $item->update(['is_active' => ! $item->is_active]);

        return back();
    }

    public function generate(Request $request): RedirectResponse
    {
        $validated = $request->validate(['period' => ['required', 'string']]);
        $result = $this->payroll->generate($validated['period'], $request->user('admin'));

        return redirect()->route('admin.payroll.show', $result['run']->id)->with('success', 'Payslips worked out.'.($result['skipped'] === [] ? '' : ' Skipped: '.implode('; ', $result['skipped']).'.'));
    }

    public function show(Request $request, PayrollRun $run): Response
    {
        $run->load('payslips');

        return Inertia::render('Admin/Payroll/Run', [
            'run' => [
                'id' => $run->id,
                'period' => $run->period,
                'status' => $run->status,
                'can_decide' => $this->payroll->mayDecide($run, $request->user('admin')),
                'awaiting' => $run->status === 'draft' && $run->approval_request_id !== null,
            ],
            'payslips' => $run->payslips->map(fn (Payslip $p): array => [
                'id' => $p->id,
                'employee' => $p->employee->full_name,
                'gross' => $p->gross,
                'absent' => $p->unpaid_absence_days,
                'net' => $p->net,
                'pay_method' => $p->pay_method,
                'lines' => $p->lines,
            ])->sortBy('employee')->values()->all(),
            'totals' => ['net' => (string) $run->payslips->sum('net'), 'bank' => (string) $run->payslips->where('pay_method', '!=', 'cash')->sum('net'), 'cash' => (string) $run->payslips->where('pay_method', 'cash')->sum('net')],
        ]);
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

    public function markPaid(PayrollRun $run): RedirectResponse
    {
        $this->payroll->markPaid($run);

        return back()->with('success', 'Marked as paid. Employees can now see their payslips.');
    }
}
