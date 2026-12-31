<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AttendanceSetting;
use App\Models\EmploymentType;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Support\Leave\Leaves;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * HR: leave types, yearly allowances per employment type, the smallest leave
 * unit, and approving the cancellation of approved leave. Gated by `attendance`.
 */
class LeaveController extends Controller
{
    private const WAITING = ['pending', 'cancel_requested'];

    public function __construct(private readonly Leaves $leaves) {}

    public function index(Request $request): Response
    {
        $admin = $request->user('admin');
        $types = LeaveType::query()->orderBy('id')->get();
        $entitlements = DB::connection('admin')->table('leave_entitlements')->get()->mapWithKeys(fn ($e): array => ["{$e->employment_type_id}:{$e->leave_type_id}" => (string) $e->days]);

        // A person whose leave approval covers only their own team sees only their team's requests.
        $visible = fn () => LeaveRequest::query()->with(['employee', 'type'])->latest()
            ->when($admin->scopeFor('leave.approve') === 'team', function ($query) use ($admin): void {
                $meId = $admin->employee->id ?? 0;

                $query->whereHas('employee', fn ($employee) => $employee->where('id', '!=', $meId)->where(fn ($q) => $q
                    ->where('reports_to_employee_id', $meId)
                    ->orWhereExists(fn ($sub) => $sub->from('employee_secondary_managers')->whereColumn('employee_secondary_managers.employee_id', 'employees.id')->where('employee_secondary_managers.manager_employee_id', $meId))
                    ->orWhereIn('department_id', DB::connection('admin')->table('departments')->where('team_leader_employee_id', $meId)->select('id'))));
            });

        // Everything still waiting for a decision, however old, then the latest 50 of the rest.
        $waiting = $visible()->whereIn('status', self::WAITING)->get();
        $decidable = $this->leaves->decidable($waiting, $admin);
        $rows = $waiting->concat($visible()->whereNotIn('status', self::WAITING)->limit(50)->get());

        return Inertia::render('Admin/Attendance/Leave', [
            'types' => $types->map(fn (LeaveType $t): array => ['id' => $t->id, 'name' => $t->name, 'is_active' => $t->is_active])->all(),
            'employmentTypes' => EmploymentType::query()->orderBy('name')->get(['id', 'name']),
            'entitlements' => $entitlements,
            'min_unit' => $this->plain(AttendanceSetting::current()->leave_min_unit),
            'hour_step' => AttendanceSetting::current()->leave_hour_step === null ? '' : $this->plain(AttendanceSetting::current()->leave_hour_step),
            'hours_per_day' => (string) AttendanceSetting::current()->leave_hours_per_day,
            'requests' => $rows
                ->map(fn (LeaveRequest $l): array => [
                    'id' => $l->id,
                    'employee' => data_get($l, 'employee.full_name') ?? '—',
                    'type' => data_get($l, 'type.name') ?? '—',
                    'from' => $l->from_date->toDateString(),
                    'to' => $l->to_date->toDateString(),
                    'days' => $l->days,
                    'hours' => $l->getAttribute('hours'),
                    'status' => $l->status,
                    // A request waiting for a Super Admin (its person has no manager, or leads a team) is decided here too.
                    'can_decide' => $decidable[$l->id] ?? false,
                ])->all(),
        ]);
    }

    /** "1.0" and "0.50" as the choices the screen knows them by ("1", "0.5"). */
    private function plain(mixed $number): string
    {
        return (string) (float) $number;
    }

    public function storeType(Request $request): RedirectResponse
    {
        LeaveType::create($request->validate(['name' => ['required', 'string', 'max:60']]));

        return back()->with('success', 'Leave type added.');
    }

    /**
     * Hide a leave type (staff can no longer ask for it; old requests and balances stay) or show it again.
     */
    public function updateType(Request $request, LeaveType $type): RedirectResponse
    {
        $validated = $request->validate(['is_active' => ['required', 'boolean']]);

        $type->update(['is_active' => (bool) $validated['is_active']]);

        return back()->with('success', $type->is_active ? 'Leave type shown again.' : 'Leave type hidden. Staff can no longer ask for it.');
    }

    /**
     * Remove a leave type that nobody has ever used. One with requests is only hidden, so history stays readable.
     */
    public function destroyType(LeaveType $type): RedirectResponse
    {
        if (LeaveRequest::query()->where('leave_type_id', $type->id)->exists()) {
            return back()->with('error', 'This leave type has requests, so it cannot be deleted. Hide it instead.');
        }

        DB::connection('admin')->transaction(function () use ($type): void {
            DB::connection('admin')->table('leave_entitlements')->where('leave_type_id', $type->id)->delete();
            $type->delete();
        });

        return back()->with('success', 'Leave type deleted.');
    }

    public function setEntitlement(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'employment_type_id' => ['required', 'integer', 'exists:admin.employment_types,id'],
            'leave_type_id' => ['required', 'integer', 'exists:admin.leave_types,id'],
            'days' => ['required', 'numeric', 'min:0', 'max:365'],
        ]);

        DB::connection('admin')->table('leave_entitlements')->updateOrInsert(
            ['employment_type_id' => $validated['employment_type_id'], 'leave_type_id' => $validated['leave_type_id']],
            ['days' => $validated['days'], 'created_at' => now(), 'updated_at' => now()],
        );

        return back()->with('success', 'Allowance saved. It applies to this leave year.');
    }

    public function setUnit(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'leave_min_unit' => ['sometimes', 'in:0.5,1'],
            'leave_hour_step' => ['sometimes', 'nullable', 'in:0.5,1'],
            'leave_hours_per_day' => ['sometimes', 'numeric', 'min:1', 'max:24'],
        ]);

        AttendanceSetting::current()->update($validated);

        return back()->with('success', 'Saved.');
    }

    public function decide(Request $request, LeaveRequest $leave): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'comment' => ['nullable', 'string', 'max:255']]);

        $this->leaves->decide($leave, (bool) $validated['approve'], $validated['comment'] ?? null, $request->user('admin'));

        return back()->with('success', 'Done.');
    }
}
