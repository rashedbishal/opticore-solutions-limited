<?php

namespace App\Support\Projects;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\Deliverable;
use App\Models\Department;
use App\Models\Employee;
use App\Models\OrderRequest;
use App\Models\Project;
use App\Models\ProjectHold;
use App\Models\ProjectStatus;
use App\Models\ProjectTask;
use App\Models\ProjectTemplate;
use App\Models\ServiceOrder;
use App\Models\SubProject;
use App\Models\User;
use App\Support\AgencySettings;
use App\Support\Approvals\ApprovalEngine;
use App\Support\DocumentNumbers;
use App\Support\Invoicing\Restoration;
use App\Support\Orders\OrderNotifications;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Projects and tasks (M6). One project per confirmed order, split into one
 * sub-project per department (PRJ-01); the department's Team Leader approves
 * each (PRJ-08) and each can start as soon as it is approved (PRJ-09).
 * Progress is the finished tasks' share of estimated hours (PRJ-19).
 */
class Projects
{
    public function __construct(private readonly ApprovalEngine $approvals) {}

    public function createFromOrder(ServiceOrder $order, ?string $name, ?int $pmEmployeeId): Project
    {
        if ($order->cancelled_at !== null) {
            throw ValidationException::withMessages(['order' => 'This order was cancelled.']);
        }

        if (Project::withoutGlobalScopes()->where('service_order_id', $order->id)->exists()) {
            throw ValidationException::withMessages(['order' => 'This order already has a project.']);
        }

        $first = ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->first()
            ?? throw ValidationException::withMessages(['order' => 'Add at least one project status first.']);

        /** @var Project $project */
        $project = DocumentNumbers::create(Project::class, 'PRJ', [
            'company_id' => $order->company_id,
            'service_order_id' => $order->id,
            'name' => $name ?: "Project for {$order->reference}",
            'status_id' => $first->id,
            'pm_employee_id' => $pmEmployeeId,
        ]);

        // Templates linked to the ordered service fill the project in. No template: the PM builds it by hand.
        $requestId = $order->quotation?->order_request_id;
        $serviceId = OrderRequest::withoutGlobalScopes()->whereKey($requestId)->value('service_id');
        // An order with several services gets the templates of each of them.
        $serviceIds = array_values(array_filter(array_unique([$serviceId, ...DB::table('order_request_items')->where('order_request_id', $requestId)->pluck('service_id')->all()])));

        if ($serviceIds !== []) {
            $templates = ProjectTemplate::query()->whereIn('service_id', $serviceIds)->where('is_active', true)->orderBy('id')->get();
            // Several templates on one service: their budgets add up.
            $budget = $templates->sum(fn (ProjectTemplate $t): float => (float) $t->getAttribute('default_budget'));

            if ($budget > 0) {
                $project->update(['budget' => number_format($budget, 2, '.', '')]);
            }

            $templates->each(fn (ProjectTemplate $template) => $this->applyTemplate($project, $template));
        }

        return $project;
    }

    /**
     * Copy a template into a project as a new sub-project with its tasks,
     * dependencies and default assignees. Due dates count from today.
     */
    public function applyTemplate(Project $project, ProjectTemplate $template): SubProject
    {
        return DB::transaction(function () use ($project, $template): SubProject {
            $budget = $template->getAttribute('default_budget');

            if ($project->budget === null && $budget !== null) {
                $project->update(['budget' => $budget]);
            }

            $sub = $this->addSubProject($project, $template->name, $template->department_id);
            $sub->forceFill(['template_id' => $template->id, 'template_version' => DB::table('project_template_versions')->where('project_template_id', $template->id)->max('version')])->saveQuietly();
            $created = [];

            foreach (app(TemplatePlan::class)->for($template) as $step) {
                $task = $this->addTask($sub, $step['title'], $step['hours'], $step['due_on']);
                $created[$step['position']] = $task;

                if ($step['assignee_id'] !== null) {
                    $this->assign($task, [$step['assignee_id']]);
                }
            }

            foreach ($template->tasks as $row) {
                if ($row->depends_on_position !== null && isset($created[$row->depends_on_position], $created[$row->position])) {
                    $this->addDependency($created[$row->position], $created[$row->depends_on_position]->id, 'fs');
                }
            }

            app(Milestones::class)->fromTemplate($project, $sub, $template);

            return $sub;
        });
    }

    /**
     * A warning sentence if giving this manager another project goes over the limit, else null.
     */
    public function capacityWarning(?int $pmEmployeeId, ?string $exceptProjectId = null): ?string
    {
        if ($pmEmployeeId === null) {
            return null;
        }

        $load = Project::withoutGlobalScopes()->where('pm_employee_id', $pmEmployeeId)
            ->when($exceptProjectId, fn ($q) => $q->whereKeyNot($exceptProjectId))
            ->whereHas('status', fn ($q) => $q->where('is_finished', false))->count();
        $limit = AgencySettings::int('projects.pm_capacity');

        if ($load < $limit) {
            return null;
        }

        $name = Employee::query()->whereKey($pmEmployeeId)->value('full_name');

        return "Warning: {$name} already manages {$load} unfinished projects (limit {$limit}).";
    }

    /**
     * "Delivered" is the project manager's decision, and needs the final files
     * to be there (PRJ-15). A Super Admin may stand in for the manager.
     */
    public function markDelivered(Project $project, Admin $by): void
    {
        $isManager = $project->pm_employee_id !== null && Employee::query()->where('admin_id', $by->getKey())->whereKey($project->pm_employee_id)->exists();

        if (! $isManager && ! $by->is_super_admin && ! $by->full_access) {
            throw ValidationException::withMessages(['delivered' => 'Only the project manager can mark this delivered.']);
        }

        $files = Deliverable::query()->where('project_id', $project->id)->with('versions')->get();

        if ($files->isEmpty() || $files->contains(fn (Deliverable $d): bool => $d->state() === 'needs_upload')) {
            throw ValidationException::withMessages(['delivered' => 'Upload every final file first.']);
        }

        // A file the client cannot see yet (uploaded but still waiting for review or release) is not delivered.
        if ($files->contains(fn (Deliverable $d): bool => $d->versions->first()?->released_at === null)) {
            throw ValidationException::withMessages(['delivered' => 'A final file is still waiting for review. Review and release every final file first.']);
        }

        $project->update(['delivered_at' => now(), 'delivered_by_name' => $by->name]);

        // Asked once, after final delivery (EXI-07).
        $ids = DB::table('project_room_members')->where('project_id', $project->id)->whereNotNull('user_id')->pluck('user_id');
        $clients = User::query()->whereIn('id', $ids)->get()->whenEmpty(fn ($c) => User::query()->where('company_id', $project->company_id)->limit(1)->get());

        $clients->each(fn (User $u) => $this->notifications()->toPerson(
            $u->email, $u->name, "How did we do on {$project->reference}?", 'Your project is delivered',
            ["{$project->name} is delivered. We would value a rating and a few words."], 'Rate the project', route('projects.show', $project->id),
        ));
    }

    private function notifications(): OrderNotifications
    {
        return app(OrderNotifications::class);
    }

    public function addSubProject(Project $project, string $name, int $departmentId): SubProject
    {
        if (! Department::query()->whereKey($departmentId)->where('is_active', true)->exists()) {
            throw ValidationException::withMessages(['department_id' => 'Choose an active department.']);
        }

        return $project->subProjects()->create(['name' => $name, 'department_id' => $departmentId, 'approval' => 'pending']);
    }

    /**
     * Who may approve: the department's Team Leader. A Super Admin or the mother
     * admin may step in when there is no Team Leader, or to cover.
     */
    public function mayDecide(SubProject $sub, Admin $admin): bool
    {
        if ($admin->is_super_admin || $admin->full_access) {
            return true;
        }

        $leader = Department::query()->whereKey($sub->department_id)->value('team_leader_employee_id');

        return $leader !== null && Employee::query()->where('admin_id', $admin->getKey())->whereKey($leader)->exists();
    }

    public function decide(SubProject $sub, bool $approve, ?string $note, Admin $by): SubProject
    {
        if (! $this->mayDecide($sub, $by)) {
            throw ValidationException::withMessages(['decision' => "Only this department's Team Leader can approve this."]);
        }

        if ($sub->approval !== 'pending') {
            throw ValidationException::withMessages(['decision' => 'This was already decided.']);
        }

        $sub->update([
            'approval' => $approve ? 'approved' : 'rejected',
            'decided_by_employee_id' => Employee::query()->where('admin_id', $by->getKey())->value('id'),
            'decided_by_name' => $by->name,
            'decided_at' => now(),
            'decision_note' => $note,
        ]);

        return $sub;
    }

    public function addTask(SubProject $sub, string $title, string $hours, ?string $dueOn): ProjectTask
    {
        if ($sub->approval === 'rejected') {
            throw ValidationException::withMessages(['title' => 'This sub-project was rejected.']);
        }

        $first = ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->firstOrFail();

        return $sub->tasks()->create([
            'title' => $title,
            'estimated_hours' => $hours,
            'due_on' => $dueOn,
            'original_due_on' => $dueOn,
            'status_id' => $first->id,
            'sort_order' => (int) $sub->tasks()->max('sort_order') + 1,
        ]);
    }

    /**
     * Change a task's status. Work only starts once the sub-project is approved.
     */
    public function setTaskStatus(ProjectTask $task, int $statusId): ProjectTask
    {
        $first = ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->value('id');
        $target = ProjectStatus::query()->findOrFail($statusId);

        $this->checkDependencies($task, $statusId !== $first, $target->is_finished);

        if ($statusId !== $first && ! $task->subProject->isApproved()) {
            throw ValidationException::withMessages(['status_id' => 'Work can start once the Team Leader approves this sub-project.']);
        }

        $task->update(['status_id' => $target->id]);

        return $task;
    }

    /**
     * Ask for a hold. A Super Admin must approve it.
     */
    public function requestHold(Project $project, string $reason, Admin $by): ProjectHold
    {
        if (ProjectHold::query()->where('project_id', $project->id)->whereIn('status', ['requested', 'active'])->exists()) {
            throw ValidationException::withMessages(['hold' => 'This project already has a hold that is waiting or running.']);
        }

        return DB::transaction(function () use ($project, $reason, $by): ProjectHold {
            $hold = ProjectHold::create(['project_id' => $project->id, 'reason' => $reason, 'status' => 'requested', 'requested_by_name' => $by->name]);

            $this->approvals->request($hold, 'project_hold', $by, ['super_admin'], "Hold {$project->reference}: {$reason}");

            return $hold;
        });
    }

    /**
     * Apply the approval result: an approved hold starts today and the project
     * moves to the "On hold" status; a rejected one just closes.
     */
    public function syncHold(ProjectHold $hold): ProjectHold
    {
        if ($hold->status !== 'requested') {
            return $hold;
        }

        $approval = ApprovalRequest::query()->where('subject_type', $hold->getMorphClass())->where('subject_id', $hold->id)->latest()->first();

        if ($approval?->status === ApprovalRequest::APPROVED) {
            $project = $hold->project;
            $onHold = ProjectStatus::query()->where('name', 'On hold')->value('id');

            $hold->update(['status' => 'active', 'started_on' => now()->toDateString(), 'previous_status_id' => $project->status_id]);

            if ($onHold !== null) {
                $project->update(['status_id' => $onHold]);
            }
        } elseif ($approval?->status === ApprovalRequest::REJECTED || $approval?->status === ApprovalRequest::CANCELLED) {
            $hold->update(['status' => 'rejected']);
        }

        return $hold;
    }

    /**
     * Mark the project as waiting for the client (PRJ-12).
     */
    public function startClientWait(Project $project, string $what): void
    {
        if ($project->getAttribute('waiting_on_client_since') !== null) {
            throw ValidationException::withMessages(['wait' => 'It is already waiting for the client.']);
        }

        $project->forceFill(['waiting_on_client_since' => now()->toDateString(), 'waiting_for' => $what, 'client_reminded_on' => null])->save();
    }

    /**
     * The client answered: the days waited are taken out of every deadline.
     */
    public function endClientWait(Project $project): int
    {
        $since = $project->getAttribute('waiting_on_client_since');

        if ($since === null) {
            throw ValidationException::withMessages(['wait' => 'It is not waiting for the client.']);
        }

        return DB::transaction(function () use ($project, $since): int {
            $days = max(0, (int) CarbonImmutable::parse($since)->diffInDays(now()->startOfDay()));

            $project->forceFill([
                'due_on' => $project->due_on?->copy()->addDays($days),
                'waiting_on_client_since' => null, 'waiting_for' => null, 'client_reminded_on' => null,
                'client_wait_days' => (int) $project->getAttribute('client_wait_days') + $days,
            ])->save();

            if ($days > 0) {
                app(Deadlines::class)->logShift($project, $days, 'client_wait', "Waiting on the client for {$days} day(s)");
                app(Milestones::class)->shiftAll($project->id, $days);
                DB::table('project_tasks')->whereIn('sub_project_id', SubProject::query()->where('project_id', $project->id)->select('id'))
                    ->whereNotNull('due_on')->update(['due_on' => DB::raw("due_on + interval '{$days} days'"), 'updated_at' => now()]);
            }

            return $days;
        });
    }

    /**
     * End a running hold: deadlines move later by the days it lasted.
     */
    public function endHold(ProjectHold $hold): ProjectHold
    {
        if ($hold->status !== 'active') {
            throw ValidationException::withMessages(['hold' => 'Only a running hold can be ended.']);
        }

        return DB::transaction(function () use ($hold): ProjectHold {
            $project = $hold->project;
            $days = max(0, (int) $hold->started_on->diffInDays(now()->startOfDay()));

            $project->update([
                'due_on' => $project->due_on?->copy()->addDays($days),
                'status_id' => $hold->previous_status_id ?? $project->status_id,
            ]);

            if ($days > 0) {
                app(Deadlines::class)->logShift($project, $days, 'hold', "On hold for {$days} day(s)");
                app(Milestones::class)->shiftAll($project->id, $days);
                DB::table('project_tasks')
                    ->whereIn('sub_project_id', SubProject::query()->where('project_id', $project->id)->select('id'))
                    ->whereNotNull('due_on')
                    ->update(['due_on' => DB::raw("due_on + interval '{$days} days'"), 'updated_at' => now()]);
            }

            $hold->update(['status' => 'ended', 'ended_on' => now()->toDateString(), 'shifted_days' => $days]);

            return $hold;
        });
    }

    /**
     * A pause for an unpaid invoice (BIL-08): approved by accounts, so it
     * starts at once. It is ended like any other hold.
     */
    public function suspendForNonPayment(Project $project, Admin $by): ProjectHold
    {
        if (ProjectHold::query()->where('project_id', $project->id)->whereIn('status', ['requested', 'active'])->exists()) {
            throw ValidationException::withMessages(['hold' => 'This project already has a hold that is waiting or running.']);
        }

        return DB::transaction(function () use ($project, $by): ProjectHold {
            $hold = ProjectHold::create([
                'project_id' => $project->id,
                'reason' => Restoration::REASON,
                'status' => 'active',
                'requested_by_name' => $by->name,
                'started_on' => now()->toDateString(),
                'previous_status_id' => $project->status_id,
            ]);
            $onHold = ProjectStatus::query()->where('name', 'On hold')->value('id');

            if ($onHold !== null) {
                $project->update(['status_id' => $onHold]);
            }

            return $hold;
        });
    }

    public const DEPENDENCY_TYPES = ['fs', 'ss', 'ff', 'sf'];

    /**
     * "This task depends on that one." fs: cannot start until that one is finished.
     * ss: cannot start until that one has started. ff: cannot finish until that
     * one is finished. sf: cannot finish until that one has started.
     */
    public function addDependency(ProjectTask $task, string $dependsOnId, string $type): void
    {
        if (! in_array($type, self::DEPENDENCY_TYPES, true)) {
            throw ValidationException::withMessages(['dependency' => 'Choose a dependency type.']);
        }

        $other = ProjectTask::query()->find($dependsOnId);

        if ($other === null || $other->id === $task->id || $other->subProject->project_id !== $task->subProject->project_id) {
            throw ValidationException::withMessages(['dependency' => 'Pick a different task from the same project.']);
        }

        if ($this->reaches($other->id, $task->id)) {
            throw ValidationException::withMessages(['dependency' => 'That would make the tasks wait for each other forever.']);
        }

        DB::table('project_task_dependencies')->updateOrInsert(
            ['project_task_id' => $task->id, 'depends_on_task_id' => $other->id],
            ['type' => $type, 'created_at' => now(), 'updated_at' => now()],
        );
    }

    public function removeDependency(ProjectTask $task, string $dependsOnId): void
    {
        DB::table('project_task_dependencies')->where(['project_task_id' => $task->id, 'depends_on_task_id' => $dependsOnId])->delete();
    }

    /**
     * Does `$from` (directly or through others) already depend on `$target`?
     */
    private function reaches(string $from, string $target): bool
    {
        $seen = [];
        $queue = [$from];

        while ($queue !== []) {
            $id = array_pop($queue);

            if ($id === $target) {
                return true;
            }

            if (isset($seen[$id])) {
                continue;
            }

            $seen[$id] = true;
            array_push($queue, ...DB::table('project_task_dependencies')->where('project_task_id', $id)->pluck('depends_on_task_id')->all());
        }

        return false;
    }

    private function checkDependencies(ProjectTask $task, bool $starting, bool $finishing): void
    {
        $first = ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->value('id');
        $rows = DB::table('project_task_dependencies')
            ->join('project_tasks', 'project_tasks.id', '=', 'project_task_dependencies.depends_on_task_id')
            ->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
            ->where('project_task_dependencies.project_task_id', $task->id)
            ->get(['project_tasks.title', 'project_task_dependencies.type', 'project_statuses.is_finished', 'project_tasks.status_id']);

        foreach ($rows as $row) {
            $started = (int) $row->status_id !== (int) $first;
            $blocked = match ($row->type) {
                'fs' => $starting && ! $row->is_finished ? 'finish' : null,
                'ss' => $starting && ! $started ? 'start' : null,
                'ff' => $finishing && ! $row->is_finished ? 'finish' : null,
                'sf' => $finishing && ! $started ? 'start' : null,
                default => null,
            };

            if ($blocked !== null) {
                $what = in_array($row->type, ['fs', 'ss'], true) ? 'start' : 'finish';

                throw ValidationException::withMessages(['status_id' => "This task cannot {$what} until \"{$row->title}\" has {$blocked}ed."]);
            }
        }
    }

    /**
     * @param  array<int, int>  $employeeIds
     */
    public function assign(ProjectTask $task, array $employeeIds): void
    {
        $valid = Employee::query()->whereIn('id', $employeeIds)->where('status', 'active')->pluck('id')->all();

        if (count($valid) !== count(array_unique($employeeIds))) {
            throw ValidationException::withMessages(['assignees' => 'Only active employees can be assigned.']);
        }

        DB::transaction(function () use ($task, $valid): void {
            DB::table('project_task_assignees')->where('project_task_id', $task->id)->whereNotIn('employee_id', $valid)->delete();

            foreach ($valid as $id) {
                DB::table('project_task_assignees')->updateOrInsert(['project_task_id' => $task->id, 'employee_id' => $id], ['created_at' => now(), 'updated_at' => now()]);
            }
        });
    }

    /**
     * Finished work as a whole percent of the estimated hours.
     */
    public function progress(Project $project): int
    {
        $rows = DB::table('project_tasks')
            ->join('sub_projects', 'sub_projects.id', '=', 'project_tasks.sub_project_id')
            ->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
            ->where('sub_projects.project_id', $project->id)->where('sub_projects.approval', '!=', 'rejected')
            ->get(['project_tasks.estimated_hours', 'project_statuses.is_finished']);

        $total = BigDecimal::zero();
        $done = BigDecimal::zero();

        foreach ($rows as $row) {
            $total = $total->plus($row->estimated_hours);
            $done = $row->is_finished ? $done->plus($row->estimated_hours) : $done;
        }

        return $total->isZero() ? 0 : $done->multipliedBy(100)->dividedBy($total, 0, RoundingMode::HalfUp)->toInt();
    }
}
