<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\Payslip;
use Brick\Math\BigDecimal;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\LaravelPdf\Facades\Pdf;
use Spatie\LaravelPdf\PdfBuilder;

/**
 * An employee's own payslips, once the payroll is paid.
 */
class PayslipController extends Controller
{
    public function pdf(Request $request, Payslip $payslip): PdfBuilder
    {
        $employee = Employee::query()->with(['department', 'designation'])->where('admin_id', $request->user('admin')->getKey())->first();

        // Only your own, and only once the month is paid.
        abort_unless($employee !== null && $payslip->employee_id === $employee->id && $payslip->run->status === 'paid', 404);

        return Pdf::view('pdf.payslip', ['payslip' => $payslip, 'employee' => $employee])->format('a4')->name("payslip-{$payslip->run->period}.pdf");
    }

    public function statement(Request $request, int $year): PdfBuilder
    {
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->firstOrFail();
        $payslips = Payslip::query()->with('run')->where('employee_id', $employee->id)
            ->whereHas('run', fn ($q) => $q->where('status', 'paid')->where('period', 'like', "{$year}-%"))->get()
            ->sortBy(fn (Payslip $p) => $p->run->period)->values();

        abort_if($payslips->isEmpty(), 404);

        $total = $payslips->reduce(fn (BigDecimal $sum, Payslip $p): BigDecimal => $sum->plus($p->net), BigDecimal::zero()->toScale(2));

        return Pdf::view('pdf.salary-statement', ['employee' => $employee, 'payslips' => $payslips, 'year' => $year, 'total' => (string) $total])
            ->format('a4')->name("salary-statement-{$year}.pdf");
    }

    public function index(Request $request): Response|RedirectResponse
    {
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        return Inertia::render('Staff/Payslips', [
            'payslips' => Payslip::query()->with('run')->where('employee_id', $employee->id)
                ->whereHas('run', fn ($q) => $q->where('status', 'paid'))->get()->sortByDesc(fn (Payslip $p) => $p->run->period)->map(fn (Payslip $p): array => [
                    'id' => $p->id,
                    'period' => $p->run->period,
                    'net' => $p->net,
                    'pay_method' => $p->pay_method,
                    'lines' => $p->lines,
                ])->values()->all(),
        ]);
    }
}
