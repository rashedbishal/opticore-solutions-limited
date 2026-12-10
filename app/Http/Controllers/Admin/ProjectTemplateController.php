<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectTemplate;
use App\Models\ProjectTemplateTask;
use App\Models\Service;
use App\Support\Projects\Projects;
use App\Support\Projects\TemplatePlan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Work templates. Gated by the `projects` permission key.
 */
class ProjectTemplateController extends Controller
{
    public function __construct(private readonly Projects $projects) {}

    public function index(): Response
    {
        return Inertia::render('Admin/Project/Templates', [
            'templates' => ProjectTemplate::query()->with('tasks')->orderBy('name')->get()->map(fn (ProjectTemplate $t): array => [
                'id' => $t->id,
                'name' => $t->name,
                'department_id' => $t->department_id,
                'service_id' => $t->service_id,
                'is_active' => $t->is_active,
                'tasks' => $t->tasks->map(fn (ProjectTemplateTask $row): array => [
                    'id' => $row->id,
                    'position' => $row->position,
                    'title' => $row->title,
                    'estimated_hours' => $row->estimated_hours,
                    'due_offset_days' => $row->due_offset_days,
                    'default_assignee_employee_id' => $row->default_assignee_employee_id,
                    'depends_on_position' => $row->depends_on_position,
                ])->all(),
            ])->all(),
            'departments' => Department::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'services' => Service::query()->orderBy('name')->get(['id', 'name']),
            'employees' => Employee::query()->where('status', 'active')->orderBy('full_name')->get(['id', 'full_name as name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'department_id' => ['required', 'integer'],
            'service_id' => ['nullable', 'string', 'exists:services,id'],
        ]);

        ProjectTemplate::create($validated);

        return back()->with('success', 'Template created. Add its tasks.');
    }

    public function update(Request $request, ProjectTemplate $template): RedirectResponse
    {
        $template->update($request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'service_id' => ['nullable', 'string', 'exists:services,id'],
            'is_active' => ['sometimes', 'boolean'],
        ]));

        return back()->with('success', 'Template saved.');
    }

    public function destroy(ProjectTemplate $template): RedirectResponse
    {
        $template->delete();

        return back()->with('success', 'Template removed.');
    }

    public function storeTask(Request $request, ProjectTemplate $template): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'estimated_hours' => ['required', 'numeric', 'min:0.25', 'max:1000'],
            'due_offset_days' => ['nullable', 'integer', 'min:0', 'max:3650'],
            'default_assignee_employee_id' => ['nullable', 'integer'],
            'depends_on_position' => ['nullable', 'integer', 'min:1'],
            'auto_assign' => ['boolean'],
            'min_level' => ['nullable', 'integer', 'between:1,5'],
        ]);
        $position = (int) $template->tasks()->max('position') + 1;

        if (isset($validated['depends_on_position']) && $validated['depends_on_position'] >= $position) {
            return back()->withErrors(['depends_on_position' => 'A task can only wait for an earlier task.']);
        }

        $template->tasks()->create($validated + ['position' => $position]);

        return back();
    }

    public function destroyTask(ProjectTemplate $template, ProjectTemplateTask $task): RedirectResponse
    {
        abort_unless($task->project_template_id === $template->id, 404);

        $template->tasks()->where('depends_on_position', $task->position)->update(['depends_on_position' => null]);
        $task->delete();

        return back();
    }

    /**
     * Trial run: shows what would happen, changes nothing.
     */
    public function simulate(ProjectTemplate $template, TemplatePlan $plan): Response
    {
        return Inertia::render('Admin/Project/Simulation', [
            'name' => $template->name,
            'steps' => $plan->for($template->load('tasks')),
        ]);
    }

    public function apply(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate(['template_id' => ['required', 'integer', 'exists:project_templates,id']]);

        $this->projects->applyTemplate($project, ProjectTemplate::findOrFail($validated['template_id']));

        return back()->with('success', 'Template applied: a sub-project with its tasks was added. Its Team Leader must approve it.');
    }
}
