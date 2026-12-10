<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AttendanceSetting;
use App\Models\CompanyHoliday;
use App\Models\Employee;
use App\Models\Project;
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
        $year = (int) ($request->validate(['year' => ['nullable', 'integer', 'between:2000,2100']])['year'] ?? now()->year);

        return Inertia::render('Admin/Attendance/Holidays', [
            'year' => $year,
            'holidays' => CompanyHoliday::query()->whereYear('holiday_on', $year)->orderBy('holiday_on')->get()->map(fn (CompanyHoliday $h): array => [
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
            'holiday_on' => ['required', 'date', Rule::unique('admin.company_holidays', 'holiday_on')],
            'name' => ['required', 'string', 'max:120'],
            'is_optional' => ['boolean'],
        ]);

        $holiday = CompanyHoliday::create($validated);

        if (! $holiday->is_optional) {
            $this->warnProjectManagers($holiday, $notifications);
        }

        return back()->with('success', 'Holiday added.');
    }

    /**
     * Deadlines that land on a new holiday: suggest the next day to the PM (ATT-30).
     */
    private function warnProjectManagers(CompanyHoliday $holiday, OrderNotifications $notifications): void
    {
        $date = $holiday->holiday_on->toDateString();
        $next = $holiday->holiday_on->copy()->addDay();

        while (CompanyHoliday::closedOn($next->toDateString()) !== null || in_array($next->dayOfWeek, AttendanceSetting::current()->weekly_off_days, true)) {
            $next = $next->addDay();
        }

        Project::withoutGlobalScopes()->whereDate('due_on', $date)->whereNull('delivered_at')->get()->each(function (Project $project) use ($holiday, $next, $notifications): void {
            $manager = $project->pm_employee_id === null ? null : Employee::query()->with('account')->find($project->pm_employee_id)?->account;

            if ($manager !== null) {
                $notifications->toStaff($manager, "{$project->reference} is due on a holiday", 'A deadline falls on a holiday', ["{$holiday->name} is on {$holiday->holiday_on->format('d M Y')}. Consider moving the due date to {$next->format('d M Y')}."], 'Open the project', route('admin.projects.show', $project->id));
            }
        });
    }

    public function destroy(CompanyHoliday $holiday): RedirectResponse
    {
        $holiday->delete();

        return back()->with('success', 'Holiday removed.');
    }
}
