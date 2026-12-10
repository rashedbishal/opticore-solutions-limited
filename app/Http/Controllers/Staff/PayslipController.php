<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\Payslip;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * An employee's own payslips, once the payroll is paid.
 */
class PayslipController extends Controller
{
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
