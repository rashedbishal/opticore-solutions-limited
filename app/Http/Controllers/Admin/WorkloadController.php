<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Employee;
use App\Support\AgencySettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Open work against what each person can take on (ATT-32). Gated by the
 * `projects` permission key.
 */
class WorkloadController extends Controller
{
    public function index(): Response
    {
        $usual = AgencySettings::int('staff.weekly_capacity_hours');
        // Tasks and their assignees are in the main database, people in the admin one.
        $open = DB::table('project_task_assignees')
            ->join('project_tasks', 'project_tasks.id', '=', 'project_task_assignees.project_task_id')
            ->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
            ->where('project_statuses.is_finished', false)
            ->groupBy('project_task_assignees.employee_id')
            ->selectRaw('project_task_assignees.employee_id as id, count(*) as tasks, sum(project_tasks.estimated_hours) as hours')
            ->get()->keyBy('id');

        // A person can belong to more than one department: the main one first, then the others they are also in.
        $names = Department::query()->pluck('name', 'id');
        $also = DB::connection('admin')->table('employee_departments')->get()->groupBy('employee_id');

        return Inertia::render('Admin/Project/Workload', [
            'usual' => $usual,
            'rows' => Employee::query()->where('status', 'active')->with('department')->orderBy('full_name')->get()->map(function (Employee $e) use ($open, $usual, $names, $also): array {
                $own = $e->getAttribute('weekly_capacity_hours');
                $capacity = (int) ($own ?? $usual);
                $hours = (float) ($open[$e->id]->hours ?? 0);

                return [
                    'id' => $e->id,
                    'name' => $e->full_name,
                    'department' => collect([data_get($e, 'department.name') ?? '—'])
                        ->merge(($also[$e->id] ?? collect())->pluck('department_id')->reject(fn ($id): bool => (int) $id === (int) $e->department_id)->map(fn ($id) => $names[$id] ?? null)->filter())
                        ->unique()->implode(', '),
                    'tasks' => (int) ($open[$e->id]->tasks ?? 0),
                    'hours' => round($hours, 1),
                    'capacity' => $own,
                    'weeks' => $capacity > 0 ? round($hours / $capacity, 1) : null,
                ];
            })->sortByDesc('weeks')->values()->all(),
        ]);
    }

    public function update(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate(['capacity' => ['nullable', 'integer', 'between:0,80']]);

        $employee->forceFill(['weekly_capacity_hours' => $validated['capacity'] ?? null])->save();

        return back()->with('success', 'Saved.');
    }
}
