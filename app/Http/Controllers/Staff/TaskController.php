<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Employee;
use App\Models\ProjectStatus;
use App\Models\ProjectTask;
use App\Models\ProjectTaskFlag;
use App\Models\SubProject;
use App\Models\TaskExtensionRequest;
use App\Models\TaskTransfer;
use App\Support\Orders\OrderNotifications;
use App\Support\Projects\Assignments;
use App\Support\Projects\Deadlines;
use App\Support\Projects\Projects;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * An employee's own tasks, and a Team Leader's department work: approving
 * sub-projects, assigning within the team (TPL-10) and answering flags.
 */
class TaskController extends Controller
{
    public function __construct(private readonly Projects $projects) {}

    public function index(Request $request): Response|RedirectResponse
    {
        $employee = $this->employee($request);

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        $leads = Department::query()->where('team_leader_employee_id', $employee->id)->pluck('id');
        $names = Employee::query()->pluck('full_name', 'id');
        $row = fn (ProjectTask $t): array => [
            'id' => $t->id,
            'title' => $t->title,
            'project' => (data_get($t, 'subProject.project.reference') ?? '—').' · '.$t->subProject->name,
            'status_id' => $t->status_id,
            'priority' => $t->getAttribute('priority'),
            'due_on' => $t->due_on?->toDateString(),
            'first_due_on' => $t->getAttribute('original_due_on') !== null && substr((string) $t->getAttribute('original_due_on'), 0, 10) !== $t->due_on?->toDateString() ? substr((string) $t->getAttribute('original_due_on'), 0, 10) : null,
            'assignee_ids' => $t->assigneeIds(),
            'assignees' => collect($t->assigneeIds())->map(fn (int $id): string => $names[$id] ?? '?')->all(),
            'extension' => TaskExtensionRequest::query()->where('project_task_id', $t->id)->where('status', 'pending')->get()->map(fn (TaskExtensionRequest $x): array => ['id' => $x->id, 'by' => $x->employee_name, 'date' => $x->requested_due_on->toDateString(), 'reason' => $x->reason])->first(),
            'flags' => ProjectTaskFlag::query()->where('project_task_id', $t->id)->whereNull('resolved_at')->get()->map(fn (ProjectTaskFlag $f): array => ['id' => $f->id, 'by' => $f->employee_name, 'reason' => $f->reason])->all(),
        ];
        $open = fn (Builder $q): Builder => $q->with(['subProject.project'])->whereHas('status', fn ($s) => $s->where('is_finished', false))->orderByRaw("case priority when 'critical' then 0 when 'high' then 1 when 'medium' then 2 else 3 end")->orderByRaw('due_on asc nulls last');

        $mine = $open(ProjectTask::query()
            ->whereIn('id', DB::table('project_task_assignees')->where('employee_id', $employee->id)->select('project_task_id'))
            ->whereHas('subProject', fn ($q) => $q->where('approval', 'approved')))->get();

        $team = $leads->isEmpty() ? collect() : $open(ProjectTask::query()->whereHas('subProject', fn ($q) => $q->whereIn('department_id', $leads)->where('approval', '!=', 'rejected')))->limit(200)->get();

        return Inertia::render('Staff/Tasks', [
            'statuses' => ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->get(['id', 'name']),
            'mine' => $mine->map($row)->all(),
            'team_tasks' => $team->map($row)->all(),
            'departments' => $leads->isEmpty() ? [] : Department::query()->where('is_active', true)->whereNotIn('id', $leads)->orderBy('name')->get(['id', 'name']),
            'offers' => TaskTransfer::query()->where('status', 'pending')->whereIn('to_department_id', $leads)->get()->map(function (TaskTransfer $x): array {
                $task = ProjectTask::query()->with('subProject.project')->findOrFail($x->project_task_id);

                return ['id' => $x->id, 'task' => $task->title, 'project' => data_get($task, 'subProject.project.reference') ?? '—', 'by' => $x->requested_by_name, 'reason' => $x->reason];
            })->all(),
            'waiting' => SubProject::query()->with('project')->whereIn('department_id', $leads)->where('approval', 'pending')->get()->map(fn (SubProject $s): array => [
                'id' => $s->id,
                'name' => $s->name,
                'project' => trim(data_get($s, 'project.reference').' '.data_get($s, 'project.name')) ?: '—',
            ])->all(),
            'members' => Employee::query()->inDepartments($leads)->where('status', 'active')->orderBy('full_name')->get()->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name, 'level' => $e->skill_level, 'skills' => $e->skills])->all(),
        ]);
    }

    public function status(Request $request, ProjectTask $task): RedirectResponse
    {
        $validated = $request->validate(['status_id' => ['required', 'integer', 'exists:project_statuses,id']]);
        $employee = $this->employee($request);

        abort_unless($employee !== null && (in_array($employee->id, $task->assigneeIds(), true) || $this->leadsTask($employee, $task)), 404);

        $this->projects->setTaskStatus($task, $validated['status_id']);

        return back();
    }

    public function flag(Request $request, ProjectTask $task, OrderNotifications $notifications): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'max:500']]);
        $employee = $this->employee($request);

        abort_unless($employee !== null && in_array($employee->id, $task->assigneeIds(), true), 404);

        ProjectTaskFlag::create(['project_task_id' => $task->id, 'employee_id' => $employee->id, 'employee_name' => $employee->full_name, 'reason' => $validated['reason']]);

        $leader = Department::query()->with('teamLeader.account')->find($task->subProject->department_id)?->teamLeader?->account;

        if ($leader !== null) {
            $notifications->toStaff($leader, "Problem on a task: {$task->title}", 'A task has a problem', ["{$employee->full_name}: {$validated['reason']}"], 'Open my tasks', route('staff.tasks'));
        }

        return back()->with('success', 'Your Team Leader has been told. Keep working until they decide.');
    }

    public function askForTime(Request $request, ProjectTask $task, OrderNotifications $notifications): RedirectResponse
    {
        $validated = $request->validate(['due_on' => ['required', 'date', 'after:today'], 'reason' => ['required', 'string', 'max:500']]);
        $employee = $this->employee($request);

        abort_unless($employee !== null && in_array($employee->id, $task->assigneeIds(), true), 404);

        if (TaskExtensionRequest::query()->where('project_task_id', $task->id)->where('status', 'pending')->exists()) {
            return back()->withErrors(['due_on' => 'A request for this task is already waiting.']);
        }

        TaskExtensionRequest::create(['project_task_id' => $task->id, 'employee_id' => $employee->id, 'employee_name' => $employee->full_name, 'requested_due_on' => $validated['due_on'], 'reason' => $validated['reason']]);

        $leader = Department::query()->with('teamLeader.account')->find($task->subProject->department_id)?->teamLeader?->account;

        if ($leader !== null) {
            $notifications->toStaff($leader, "More time asked: {$task->title}", 'A request for more time', ["{$employee->full_name} asks for {$validated['due_on']}: {$validated['reason']}"], 'Open my tasks', route('staff.tasks'));
        }

        return back()->with('success', 'Sent to your Team Leader.');
    }

    public function decideTime(Request $request, TaskExtensionRequest $extension): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'answer' => ['nullable', 'string', 'max:500'], 'counter_due_on' => ['nullable', 'date', 'after_or_equal:today']]);
        $employee = $this->employee($request);
        $task = ProjectTask::query()->findOrFail($extension->project_task_id);

        abort_unless($employee !== null && $this->leadsTask($employee, $task) && $extension->status === 'pending', 404);
        // A Team Leader's own request goes to a Super Admin, not to themselves.
        abort_if($extension->employee_id === $employee->id, 403);

        $extension->update(['status' => $validated['approve'] ? 'approved' : 'rejected', 'answer' => $validated['answer'] ?? null, 'decided_by_name' => $employee->full_name, 'decided_at' => now()]);

        // A refusal can come with a different date instead (PRJ-20: decided case by case).
        $newDate = $validated['approve'] ? $extension->requested_due_on : ($validated['counter_due_on'] ?? null);

        if ($newDate !== null) {
            app(Deadlines::class)->change($task, Carbon::parse($newDate)->toDateString(), $validated['approve'] ? 'Extra time asked: '.$extension->reason : 'Another date offered: '.($validated['answer'] ?? 'no note'), $employee->full_name, 'extension');
        }

        $asker = Employee::query()->find($extension->employee_id)?->account;

        if ($asker !== null) {
            $outcome = $validated['approve'] ? 'Your extra time was approved' : ($newDate !== null ? 'Your extra time was answered with another date' : 'Your extra time was refused');
            $line = $validated['approve'] ? "New due date: {$extension->requested_due_on->toDateString()}." : ($newDate !== null ? 'Instead, the new due date is '.Carbon::parse($newDate)->toDateString().'.' : 'The due date stays.');

            app(OrderNotifications::class)->toStaff($asker, "{$outcome}: {$task->title}", $outcome, array_filter([$line, $validated['answer'] ?? null]), 'Open my tasks', route('staff.tasks'));
        }

        return back();
    }

    /**
     * A Team Leader offers a task to another department; its Team Leader must agree.
     */
    public function offer(Request $request, ProjectTask $task, OrderNotifications $notifications): RedirectResponse
    {
        $validated = $request->validate(['to_department_id' => ['required', 'integer'], 'reason' => ['required', 'string', 'max:500']]);
        $employee = $this->employee($request);

        abort_unless($employee !== null && $this->leadsTask($employee, $task), 404);

        $target = Department::query()->with('teamLeader.account')->where('is_active', true)->findOrFail($validated['to_department_id']);

        if ($target->id === $task->subProject->department_id || TaskTransfer::query()->where('project_task_id', $task->id)->where('status', 'pending')->exists()) {
            throw ValidationException::withMessages(['assignees' => 'This task is already waiting for a department, or is in that one.']);
        }

        TaskTransfer::create(['project_task_id' => $task->id, 'to_department_id' => $target->id, 'reason' => $validated['reason'], 'requested_by_name' => $employee->full_name]);

        if ($target->teamLeader?->account !== null) {
            $notifications->toStaff($target->teamLeader->account, "A task offered to your department: {$task->title}", 'A task is offered to you', ["{$employee->full_name}: {$validated['reason']}"], 'Open my tasks', route('staff.tasks'));
        }

        return back()->with('success', 'Offered. It moves once the other Team Leader agrees.');
    }

    public function answerTransfer(Request $request, TaskTransfer $transfer): RedirectResponse
    {
        $validated = $request->validate(['accept' => ['required', 'boolean']]);
        $employee = $this->employee($request);

        abort_unless($employee !== null && $transfer->status === 'pending'
            && Department::query()->whereKey($transfer->to_department_id)->where('team_leader_employee_id', $employee->id)->exists(), 404);

        DB::transaction(function () use ($transfer, $validated, $employee): void {
            $transfer->update(['status' => $validated['accept'] ? 'accepted' : 'refused', 'decided_by_name' => $employee->full_name, 'decided_at' => now()]);

            if (! $validated['accept']) {
                return;
            }

            // The task moves under the new department's part of the same project,
            // already approved because its Team Leader just agreed.
            $task = ProjectTask::query()->with('subProject.project')->findOrFail($transfer->project_task_id);
            $project = $task->subProject->project ?? abort(404);
            $sub = $project->subProjects()->where('department_id', $transfer->to_department_id)->where('approval', 'approved')->first();

            if ($sub === null) {
                $sub = $project->subProjects()->create(['name' => Department::query()->whereKey($transfer->to_department_id)->value('name'), 'department_id' => $transfer->to_department_id, 'approval' => 'approved', 'decided_by_name' => $employee->full_name, 'decided_at' => now()]);
            }

            $this->projects->assign($task, []);
            $task->update(['sub_project_id' => $sub->id]);
        });

        return back()->with('success', $validated['accept'] ? 'Taken. Assign someone from your team.' : 'Refused. It stays where it was.');
    }

    public function resolve(Request $request, ProjectTaskFlag $flag): RedirectResponse
    {
        $validated = $request->validate(['resolution' => ['required', 'string', 'max:500']]);
        $employee = $this->employee($request);

        abort_unless($employee !== null && $this->leadsTask($employee, ProjectTask::query()->findOrFail($flag->project_task_id)), 404);

        $flag->update(['resolution' => $validated['resolution'], 'resolved_by_name' => $employee->full_name, 'resolved_at' => now()]);

        return back();
    }

    public function assign(Request $request, ProjectTask $task): RedirectResponse
    {
        $validated = $request->validate(['assignees' => ['present', 'array'], 'assignees.*' => ['integer'], 'reason' => ['nullable', 'string', 'max:500']]);
        $employee = $this->employee($request);

        abort_unless($employee !== null && $this->leadsTask($employee, $task), 404);

        // A Team Leader moves work only among their own team; people from other
        // departments already on the task stay on it.
        $team = Employee::query()->inDepartments([$task->subProject->department_id])->pluck('id')->map(fn ($id): int => (int) $id)->all();
        $outsiders = array_values(array_diff($task->assigneeIds(), $team));
        $chosen = array_map('intval', $validated['assignees']);

        if (array_diff($chosen, $team, $outsiders) !== []) {
            throw ValidationException::withMessages(['assignees' => 'You can only assign people in your own department.']);
        }

        app(Assignments::class)->changeTask($task, array_values(array_unique([...array_intersect($chosen, $team), ...$outsiders])), $validated['reason'] ?? null, $employee->full_name);

        return back();
    }

    public function member(Request $request, Employee $member): RedirectResponse
    {
        $leader = $this->employee($request);

        abort_unless($leader !== null && Department::query()->whereIn('id', $member->departmentIds())->where('team_leader_employee_id', $leader->id)->exists(), 404);

        $member->update($request->validate(['skill_level' => ['nullable', 'integer', 'between:1,5'], 'skills' => ['nullable', 'string', 'max:500']]));

        return back()->with('success', 'Saved.');
    }

    public function decide(Request $request, SubProject $subProject): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean']]);

        $this->projects->decide($subProject, (bool) $validated['approve'], null, $request->user('admin'));

        return back()->with('success', 'Done.');
    }

    private function leadsTask(Employee $employee, ProjectTask $task): bool
    {
        return Department::query()->whereKey($task->subProject->department_id)->where('team_leader_employee_id', $employee->id)->exists();
    }

    private function employee(Request $request): ?Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();
    }
}
