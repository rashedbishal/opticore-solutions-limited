<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AttendanceSetting;
use App\Models\CompanyHoliday;
use App\Models\Employee;
use App\Models\PayrollRun;
use App\Models\Project;
use App\Support\Attendance\AttendanceClock;
use App\Support\Orders\OrderNotifications;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * HR: the company holiday calendar. Gated by `attendance`.
 */
class HolidayController extends Controller
{
    public function index(Request $request): Response
    {
        $year = (int) ($request->validate(['year' => ['nullable', 'integer', 'between:2000,2100']])['year'] ?? substr(app(AttendanceClock::class)->today(), 0, 4));
        $from = sprintf('%04d-01-01', $year);
        $to = sprintf('%04d-12-31', $year);

        return Inertia::render('Admin/Attendance/Holidays', [
            'year' => $year,
            'holidays' => CompanyHoliday::query()->whereBetween('holiday_on', [$from, $to])->orderBy('holiday_on')->get()->map(fn (CompanyHoliday $h): array => [
                'id' => $h->id,
                'date' => $h->holiday_on->toDateString(),
                'name' => $h->name,
                'is_optional' => $h->is_optional,
            ])->all(),
        ]);
    }

    public function store(Request $request, OrderNotifications $notifications): RedirectResponse
    {
        $validated = $request->validate([
            'holiday_on' => ['required', 'date_format:Y-m-d', Rule::unique('admin.company_holidays', 'holiday_on')],
            'name' => ['required', 'string', 'max:120'],
            'is_optional' => ['boolean'],
        ], ['holiday_on.unique' => 'There is already a holiday on that date.']);

        $holiday = CompanyHoliday::create($validated);

        if (! $holiday->is_optional) {
            $this->warnProjectManagers($holiday, $notifications);
        }

        return back()->with('success', 'Holiday added.');
    }

    /**
     * Change a holiday. A holiday that has already passed keeps its date and kind (attendance, leave and pay for that
     * day were worked out with it); only its name can be corrected.
     */
    public function update(Request $request, CompanyHoliday $holiday, OrderNotifications $notifications): RedirectResponse
    {
        $validated = $request->validate([
            'holiday_on' => ['required', 'date_format:Y-m-d', Rule::unique('admin.company_holidays', 'holiday_on')->ignore($holiday->id)],
            'name' => ['required', 'string', 'max:120'],
            'is_optional' => ['boolean'],
        ], ['holiday_on.unique' => 'There is already a holiday on that date.']);
        $validated['is_optional'] = (bool) ($validated['is_optional'] ?? false);
        $past = $holiday->holiday_on->toDateString() < now('Asia/Dhaka')->toDateString();

        if ($past && ($validated['holiday_on'] !== $holiday->holiday_on->toDateString() || $validated['is_optional'] !== $holiday->is_optional)) {
            return back()->withErrors(['holiday_on' => 'This holiday has already passed, so its date and kind cannot change. Only the name can.']);
        }

        $moved = $validated['holiday_on'] !== $holiday->holiday_on->toDateString() || (! $validated['is_optional'] && $holiday->is_optional);
        $holiday->update($validated);

        // A holiday that now closes the office on a new day: deadlines there are worth a second look.
        if ($moved && ! $holiday->is_optional) {
            $this->warnProjectManagers($holiday->fresh(), $notifications);
        }

        return back()->with('success', 'Holiday saved.');
    }

    /**
     * Deadlines that land on a new holiday: suggest the next day to the PM (ATT-30).
     */
    private function warnProjectManagers(CompanyHoliday $holiday, OrderNotifications $notifications): void
    {
        $date = $holiday->holiday_on->toDateString();
        $next = $holiday->holiday_on->copy()->addDay();

        $off = AttendanceSetting::current()->weekly_off_days;

        // (a stop after two weeks: a calendar with every day off could otherwise never end)
        for ($tries = 0; $tries < 14 && (CompanyHoliday::closedOn($next->toDateString()) !== null || in_array($next->dayOfWeek, $off, true)); $tries++) {
            $next = $next->addDay();
        }

        Project::withoutGlobalScopes()->where('due_on', $date)->whereNull('delivered_at')->get()->each(function (Project $project) use ($holiday, $next, $notifications): void {
            $manager = $project->pm_employee_id === null ? null : Employee::query()->with('account')->find($project->pm_employee_id)?->account;

            if ($manager !== null) {
                $notifications->toStaff($manager, "{$project->reference} is due on a holiday", 'A deadline falls on a holiday', ["{$holiday->name} is on {$holiday->holiday_on->format('d M Y')}. Consider moving the due date to {$next->format('d M Y')}."], 'Open the project', route('admin.projects.show', $project->id));
            }
        });
    }

    public function destroy(CompanyHoliday $holiday): RedirectResponse
    {
        // Pay for that month was worked out with this day off, so it cannot be taken back afterwards.
        if ($holiday->holiday_on->toDateString() <= app(AttendanceClock::class)->today() && PayrollRun::query()->where('period', $holiday->holiday_on->format('Y-m'))->where('status', '!=', 'draft')->exists()) {
            return back()->with('error', "The {$holiday->holiday_on->format('F Y')} payroll is already approved or paid, so this holiday has to stay.");
        }

        $holiday->delete();

        return back()->with('success', 'Holiday removed.');
    }
}
