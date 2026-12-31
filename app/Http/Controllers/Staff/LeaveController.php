<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\AttendanceSetting;
use App\Models\CompanyHoliday;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Support\AgencySettings;
use App\Support\Attendance\AttendanceClock;
use App\Support\Leave\Leaves;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The employee's own leave, plus the requests waiting for them to decide.
 */
class LeaveController extends Controller
{
    public function __construct(private readonly Leaves $leaves) {}

    /**
     * Take or give back an optional holiday (ATT-29).
     */
    public function optionalHoliday(Request $request, CompanyHoliday $holiday): RedirectResponse
    {
        $employee = $this->employee($request);
        abort_if($employee === null || ! $holiday->is_optional, 404);

        return DB::connection('admin')->transaction(function () use ($employee, $holiday): RedirectResponse {
            // One change at a time for this person: two quick clicks must not get past the yearly limit together.
            Employee::query()->whereKey($employee->id)->lockForUpdate()->first();

            $claims = DB::connection('admin')->table('optional_holiday_claims');
            $mine = $claims->clone()->where('employee_id', $employee->id);

            if ($mine->clone()->where('company_holiday_id', $holiday->id)->exists()) {
                $mine->clone()->where('company_holiday_id', $holiday->id)->delete();

                return back()->with('success', 'Given back. It is a normal working day for you.');
            }

            if ($holiday->holiday_on->toDateString() <= app(AttendanceClock::class)->today()) {
                return back()->withErrors(['optional' => 'That day has passed.']);
            }

            $taken = $claims->clone()->join('company_holidays', 'company_holidays.id', '=', 'optional_holiday_claims.company_holiday_id')
                ->where('optional_holiday_claims.employee_id', $employee->id)->whereYear('company_holidays.holiday_on', $holiday->holiday_on->year)->count();

            if ($taken >= AgencySettings::int('leave.optional_holidays')) {
                return back()->withErrors(['optional' => 'You have taken all the optional holidays you can this year.']);
            }

            $claims->clone()->insert(['employee_id' => $employee->id, 'company_holiday_id' => $holiday->id, 'created_at' => now(), 'updated_at' => now()]);

            return back()->with('success', 'Optional holiday taken.');
        });
    }

    public function index(Request $request): Response|RedirectResponse
    {
        $employee = $this->employee($request);

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        $admin = $request->user('admin');
        $year = (int) substr(app(AttendanceClock::class)->today(), 0, 4);
        $types = LeaveType::query()->where('is_active', true)->orderBy('id')->get();
        $balances = $this->leaves->balances($employee, $types, $year);
        $claimed = DB::connection('admin')->table('optional_holiday_claims')->where('employee_id', $employee->id)->pluck('company_holiday_id')->flip();
        $waiting = LeaveRequest::query()->with(['employee', 'type'])->whereIn('status', ['pending', 'cancel_requested'])->where('employee_id', '!=', $employee->id)->latest()->get();
        $decidable = $this->leaves->decidable($waiting, $admin);
        $row = fn (LeaveRequest $l): array => [
            'id' => $l->id,
            'employee' => data_get($l, 'employee.full_name') ?? '—',
            'type' => data_get($l, 'type.name') ?? '—',
            'from' => $l->from_date->toDateString(),
            'to' => $l->to_date->toDateString(),
            'days' => $l->days,
            'hours' => $l->getAttribute('hours'),
            'reason' => $l->reason,
            'status' => $l->status,
        ];

        return Inertia::render('Staff/Leave', [
            'year' => $year,
            'optional' => [
                'allowed' => AgencySettings::int('leave.optional_holidays'),
                'holidays' => CompanyHoliday::query()->where('is_optional', true)->whereYear('holiday_on', $year)->orderBy('holiday_on')->get()->map(fn (CompanyHoliday $h): array => [
                    'id' => $h->id,
                    'name' => $h->name,
                    'date' => $h->holiday_on->toDateString(),
                    'taken' => $claimed->has($h->id),
                ])->all(),
            ],
            'allow_half_day' => (float) AttendanceSetting::current()->leave_min_unit <= 0.5,
            'hour_step' => AttendanceSetting::current()->leave_hour_step,
            'hours_per_day' => (string) AttendanceSetting::current()->leave_hours_per_day,
            'balances' => $types->map(fn (LeaveType $t): array => ['id' => $t->id, 'name' => $t->name] + $balances[$t->id])->all(),
            'mine' => LeaveRequest::query()->with(['employee', 'type'])->where('employee_id', $employee->id)->latest('from_date')->limit(30)->get()->map($row)->all(),
            'to_decide' => $waiting->filter(fn (LeaveRequest $l): bool => $decidable[$l->id] ?? false)->map($row)->values()->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'leave_type_id' => ['required', 'integer'],
            'from_date' => ['required', 'date'],
            'to_date' => ['required', 'date'],
            'half_day' => ['boolean'],
            'hours' => ['nullable', 'numeric', 'min:0.5'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $this->leaves->request(
            $this->employee($request) ?? abort(403),
            $validated['leave_type_id'],
            Carbon::parse($validated['from_date']),
            Carbon::parse($validated['to_date']),
            (bool) ($validated['half_day'] ?? false),
            $validated['reason'] ?? null,
            isset($validated['hours']) ? (string) $validated['hours'] : null,
        );

        return back()->with('success', 'Leave requested. It has been sent for approval.');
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
