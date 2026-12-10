<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\AttendanceSetting;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Support\Leave\Leaves;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The employee's own leave, plus the requests waiting for them to decide.
 */
class LeaveController extends Controller
{
    public function __construct(private readonly Leaves $leaves) {}

    public function index(Request $request): Response|RedirectResponse
    {
        $employee = $this->employee($request);

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        $admin = $request->user('admin');
        $year = (int) now()->year;
        $row = fn (LeaveRequest $l): array => [
            'id' => $l->id,
            'employee' => $l->employee->full_name,
            'type' => $l->type->name,
            'from' => $l->from_date->toDateString(),
            'to' => $l->to_date->toDateString(),
            'days' => $l->days,
            'reason' => $l->reason,
            'status' => $l->status,
        ];

        return Inertia::render('Staff/Leave', [
            'year' => $year,
            'allow_half_day' => (float) AttendanceSetting::current()->leave_min_unit <= 0.5,
            'balances' => LeaveType::query()->where('is_active', true)->orderBy('id')->get()->map(fn (LeaveType $t): array => [
                'id' => $t->id,
                'name' => $t->name,
                'entitled' => $this->leaves->entitled($employee, $t->id),
                'left' => $this->leaves->balance($employee, $t->id, $year),
            ])->all(),
            'mine' => LeaveRequest::query()->with(['employee', 'type'])->where('employee_id', $employee->id)->latest('from_date')->limit(30)->get()->map($row)->all(),
            'to_decide' => LeaveRequest::query()->with(['employee', 'type'])->whereIn('status', ['pending', 'cancel_requested'])->where('employee_id', '!=', $employee->id)->latest()->get()
                ->filter(fn (LeaveRequest $l): bool => $this->leaves->mayDecide($l, $admin))->map($row)->values()->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'leave_type_id' => ['required', 'integer'],
            'from_date' => ['required', 'date'],
            'to_date' => ['required', 'date'],
            'half_day' => ['boolean'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $this->leaves->request(
            $this->employee($request) ?? abort(403),
            $validated['leave_type_id'],
            Carbon::parse($validated['from_date']),
            Carbon::parse($validated['to_date']),
            (bool) ($validated['half_day'] ?? false),
            $validated['reason'] ?? null,
        );

        return back()->with('success', 'Leave requested. Your manager has been asked to approve it.');
    }

    public function cancel(Request $request, LeaveRequest $leave): RedirectResponse
    {
        $result = $this->leaves->cancel($leave, $this->employee($request) ?? abort(403));

        return back()->with('success', $result->status === 'cancelled' ? 'Leave cancelled.' : 'Cancellation sent to HR. Your days come back once HR agrees.');
    }

    public function decide(Request $request, LeaveRequest $leave): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'comment' => ['nullable', 'string', 'max:255']]);

        $this->leaves->decide($leave, (bool) $validated['approve'], $validated['comment'] ?? null, $request->user('admin'));

        return back()->with('success', 'Done.');
    }

    private function employee(Request $request): ?Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();
    }
}
