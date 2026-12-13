<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectTemplate;
use App\Models\ProjectTemplateMilestone;
use App\Models\ProjectTemplateTask;
use App\Models\Service;
use App\Support\Orders\OrderNotifications;
use App\Support\Projects\Projects;
use App\Support\Projects\TemplatePlan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
            'templates' => ProjectTemplate::query()->with(['tasks', 'milestones'])->orderBy('name')->get()->map(fn (ProjectTemplate $t): array => [
                'id' => $t->id,
                'name' => $t->name,
                'department_id' => $t->department_id,
                'service_id' => $t->service_id,
                'is_active' => $t->is_active,
                'default_budget' => $t->getAttribute('default_budget'),
                'versions' => DB::table('project_template_versions')->where('project_template_id', $t->id)->orderByDesc('version')->get(['version', 'published_by_name', 'created_at'])->map(fn ($v): string => "v{$v->version} ".substr((string) $v->created_at, 0, 10)." by {$v->published_by_name}")->all(),
                'milestones' => $t->milestones->map(fn ($m): array => ['id' => $m->id, 'name' => $m->name, 'due_offset_days' => $m->due_offset_days, 'client_facing' => $m->client_facing])->all(),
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

        // Only a Super Admin publishes; anyone else's template starts as a draft.
        $template = ProjectTemplate::create($validated + ['is_active' => $this->isSuperAdmin($request)]);
        $template->is_active && $this->freeze($template, $request->user('admin')->name);

        if (! $template->is_active) {
            $this->askToPublish($request, $template);
        }

        return back()->with('success', $this->isSuperAdmin($request) ? 'Template created. Add its tasks.' : 'Draft created. Add its tasks, then ask a Super Admin to publish it.');
    }

    public function update(Request $request, ProjectTemplate $template): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'service_id' => ['nullable', 'string', 'exists:services,id'],
            'is_active' => ['sometimes', 'boolean'],
            'default_budget' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:999999999'],
        ]);

        if (($validated['is_active'] ?? false) && ! $template->is_active && ! $this->isSuperAdmin($request)) {
            return back()->withErrors(['is_active' => 'Only a Super Admin can publish a template.']);
        }

        $wasPublished = $template->is_active;
        $template->update($validated);

        if (! $wasPublished && $template->is_active) {
            $this->freeze($template, $request->user('admin')->name);
        }

        return back()->with('success', $this->backToDraft($request, $template, array_keys($validated) !== ['is_active']) ?? 'Template saved.');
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
        $notice = $this->backToDraft($request, $template);

        return $notice === null ? back() : back()->with('success', $notice);
    }

    /**
     * A copy as a draft: same tasks, milestones and budget. It is not linked to a
     * service, so it cannot fill projects in until a Super Admin publishes it.
     */
    public function duplicate(Request $request, ProjectTemplate $template): RedirectResponse
    {
        $template->load(['tasks', 'milestones']);

        DB::transaction(function () use ($template, $request): void {
            $copy = ProjectTemplate::create([
                'name' => 'Copy of '.$template->name,
                'department_id' => $template->department_id,
                'service_id' => null,
                'default_budget' => $template->getAttribute('default_budget'),
                'is_active' => false,
            ]);

            foreach ($template->tasks as $row) {
                $copy->tasks()->create($row->only(['position', 'title', 'estimated_hours', 'due_offset_days', 'default_assignee_employee_id', 'depends_on_position', 'auto_assign', 'min_level']));
            }

            foreach ($template->milestones as $row) {
                $copy->milestones()->create($row->only(['position', 'name', 'due_offset_days', 'client_facing']));
            }

            $this->askToPublish($request, $copy);
        });

        return back()->with('success', 'Copied as a draft. Change it, then ask a Super Admin to publish it.');
    }

    public function storeMilestone(Request $request, ProjectTemplate $template): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'due_offset_days' => ['nullable', 'integer', 'min:0', 'max:3650'],
            'client_facing' => ['boolean'],
        ]);

        $template->milestones()->create($validated + ['position' => (int) $template->milestones()->max('position') + 1]);
        $notice = $this->backToDraft($request, $template);

        return $notice === null ? back() : back()->with('success', $notice);
    }

    public function destroyMilestone(Request $request, ProjectTemplate $template, ProjectTemplateMilestone $milestone): RedirectResponse
    {
        abort_unless($milestone->project_template_id === $template->id, 404);

        $milestone->delete();
        $notice = $this->backToDraft($request, $template);

        return $notice === null ? back() : back()->with('success', $notice);
    }

    public function destroyTask(Request $request, ProjectTemplate $template, ProjectTemplateTask $task): RedirectResponse
    {
        abort_unless($task->project_template_id === $template->id, 404);

        $template->tasks()->where('depends_on_position', $task->position)->update(['depends_on_position' => null]);
        $task->delete();
        $notice = $this->backToDraft($request, $template);

        return $notice === null ? back() : back()->with('success', $notice);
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

        $template = ProjectTemplate::findOrFail($validated['template_id']);

        if (! $template->is_active) {
            return back()->withErrors(['template_id' => 'That template is a draft. A Super Admin has to publish it.']);
        }

        $this->projects->applyTemplate($project, $template);

        return back()->with('success', 'Template applied: a sub-project with its tasks was added. Its Team Leader must approve it.');
    }

    /**
     * Keep a copy of what was published, so later changes never rewrite history.
     */
    private function freeze(ProjectTemplate $template, string $by): void
    {
        $template->load(['tasks', 'milestones']);

        DB::table('project_template_versions')->insert([
            'project_template_id' => $template->id,
            'version' => (int) DB::table('project_template_versions')->where('project_template_id', $template->id)->max('version') + 1,
            'snapshot' => json_encode(['name' => $template->name, 'default_budget' => $template->getAttribute('default_budget'), 'tasks' => $template->tasks->map(fn ($t): array => $t->only(['position', 'title', 'estimated_hours', 'due_offset_days', 'default_assignee_employee_id', 'depends_on_position']))->all(), 'milestones' => $template->milestones->map(fn ($m): array => $m->only(['position', 'name', 'due_offset_days', 'client_facing']))->all()]),
            'published_by_name' => $by,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function askToPublish(Request $request, ProjectTemplate $template): void
    {
        $by = $request->user('admin')->name;

        Admin::query()->whereNull('disabled_at')->where(fn ($q) => $q->where('is_super_admin', true)->orWhere('full_access', true))->get()
            ->each(fn (Admin $admin) => app(OrderNotifications::class)->toStaff($admin, "Template waiting to be published: {$template->name}", 'A template is waiting', ["{$by} saved a draft of the template \"{$template->name}\"."], 'Open templates', route('admin.projects.templates.index')));
    }

    private function isSuperAdmin(Request $request): bool
    {
        $admin = $request->user('admin');

        return $admin->is_super_admin || $admin->full_access;
    }

    /**
     * A published template changed by someone else goes back to draft until a
     * Super Admin has looked at it again.
     */
    private function backToDraft(Request $request, ProjectTemplate $template, bool $contentChanged = true): ?string
    {
        if (! $contentChanged || ! $template->is_active || $this->isSuperAdmin($request)) {
            return null;
        }

        $template->update(['is_active' => false]);
        $this->askToPublish($request, $template);

        return 'Saved as a draft. A Super Admin needs to publish it again.';
    }
}
