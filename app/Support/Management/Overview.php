<?php

namespace App\Support\Management;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\AttendanceRecord;
use App\Models\Employee;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\LeaveRequest;
use App\Models\OrderRequest;
use App\Models\Project;
use App\Models\VendorBill;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Attendance\AttendanceClock;
use Illuminate\Support\Facades\DB;

/**
 * What management needs at a glance: everything waiting for a decision, and
 * the day's figures.
 */
class Overview
{
    /** Where each kind of approval is decided. */
    private const WHERE = [
        'quotation' => ['Quotation', '/admin/quotations'],
        'project_hold' => ['Project hold', '/admin/projects'],
        'project_recovery' => ['Recovery plan', '/admin/projects'],
        'project_budget' => ['Project budget', '/admin/projects'],
        'expense' => ['Expense', '/admin/expenses'],
        'leave' => ['Leave', '/staff/leave'],
        'leave_cancel' => ['Leave cancellation', '/admin/attendance/leave'],
        'attendance_correction' => ['Attendance correction', '/admin/attendance'],
        'attendance_field' => ['Field work', '/admin/attendance'],
        'credit_note' => ['Credit note', '/admin/invoices'],
        'payroll' => ['Payroll', '/admin/payroll'],
        'payroll_reopen' => ['Reopen payroll', '/admin/payroll'],
    ];

    public function __construct(private readonly ApprovalEngine $approvals) {}

    /**
     * Pending approvals, marked with whether this person can decide them.
     *
     * @return array<int, array<string, mixed>>
     */
    public function waiting(Admin $admin): array
    {
        $rows = [];

        foreach (['pgsql', 'admin'] as $connection) {
            foreach (ApprovalRequest::on($connection)->with('steps')->where('status', ApprovalRequest::PENDING)->oldest()->limit(100)->get() as $request) {
                $step = $request->steps->firstWhere('status', ApprovalStep::PENDING);
                [$label, $url] = self::WHERE[$request->type] ?? [$request->type, '/admin'];

                $rows[] = [
                    'id' => $request->id,
                    'kind' => $label,
                    'url' => $url,
                    'reason' => $request->reason,
                    'by' => $request->requester_name,
                    'since' => $request->created_at->toDateString(),
                    'mine' => $step !== null && $this->approvals->canDecide($request, $step, $admin),
                ];
            }
        }

        usort($rows, fn (array $a, array $b): int => [$b['mine'], $a['since']] <=> [$a['mine'], $b['since']]);

        return $rows;
    }

    /**
     * @return array<int, array{label: string, value: string, url: string}>
     */
    public function figures(): array
    {
        $today = now(AttendanceClock::TIMEZONE)->toDateString();
        $open = [Invoice::ISSUED, Invoice::PARTIALLY_PAID];
        $owed = Invoice::withoutGlobalScopes()->whereIn('status', $open)->groupBy('currency')
            ->selectRaw('currency, sum(amount - paid_amount - tax_withheld_amount - credited_amount) as total')->pluck('total', 'currency')
            ->map(fn ($total, $currency): string => "{$total} {$currency}")->implode(' + ');
        $active = Employee::query()->where('status', 'active')->count();
        $present = AttendanceRecord::query()->whereDate('work_date', $today)->count();
        $onLeave = LeaveRequest::query()->whereIn('status', ['approved', 'cancel_requested'])->whereDate('from_date', '<=', $today)->whereDate('to_date', '>=', $today)->count();
        $lateTasks = DB::table('project_tasks')->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
            ->where('project_statuses.is_finished', false)->where('project_tasks.due_on', '<', $today)->count();
        $bills = (string) VendorBill::query()->whereIn('status', ['unpaid', 'partial'])->sum(DB::raw('amount - paid'));

        return [
            ['label' => 'New order requests', 'value' => (string) OrderRequest::withoutGlobalScopes()->where('status', 'new')->count(), 'url' => '/admin/order-requests'],
            ['label' => 'Unfinished projects', 'value' => (string) Project::withoutGlobalScopes()->whereHas('status', fn ($q) => $q->where('is_finished', false))->count(), 'url' => '/admin/projects'],
            ['label' => 'Late tasks', 'value' => (string) $lateTasks, 'url' => '/admin/projects'],
            ['label' => 'Clients owe', 'value' => $owed === '' ? '0' : $owed, 'url' => '/admin/invoices'],
            ['label' => 'Overdue invoices', 'value' => (string) Invoice::withoutGlobalScopes()->whereIn('status', $open)->where('due_on', '<', $today)->count(), 'url' => '/admin/invoices'],
            ['label' => 'Owed to vendors (BDT)', 'value' => $bills, 'url' => '/admin/expenses/vendors'],
            ['label' => 'Expenses to pay back', 'value' => (string) Expense::query()->where('status', 'approved')->count(), 'url' => '/admin/expenses'],
            ['label' => 'Signed in today', 'value' => "{$present} of {$active}", 'url' => '/admin/attendance'],
            ['label' => 'On leave today', 'value' => (string) $onLeave, 'url' => '/admin/attendance/leave'],
        ];
    }
}
