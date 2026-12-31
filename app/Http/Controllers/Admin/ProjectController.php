<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Conversation;
use App\Models\Deliverable;
use App\Models\DeliverableVersion;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectBudgetRequest;
use App\Models\ProjectHold;
use App\Models\ProjectMilestone;
use App\Models\ProjectRecoveryAction;
use App\Models\ProjectRecoveryPlan;
use App\Models\ProjectStatus;
use App\Models\ProjectTask;
use App\Models\ProjectTemplate;
use App\Models\ServiceOrder;
use App\Models\SubProject;
use App\Models\User;
use App\Support\Ai\AiSwitch;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Finance\Budgets;
use App\Support\Finance\RevenueAllocations;
use App\Support\Projects\Assignments;
use App\Support\Projects\Closure;
use App\Support\Projects\Deadlines;
use App\Support\Projects\Milestones;
use App\Support\Projects\ProjectRisk;
use App\Support\Projects\ProjectRoom;
use App\Support\Projects\Projects;
use App\Support\Projects\RecoveryPlans;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Projects and tasks. Gated by the `projects` permission key; approving a
 * sub-project is further limited to that department's Team Leader.
 */
class ProjectController extends Controller
{
    public function __construct(private readonly Projects $projects, private readonly ApprovalEngine $approvals) {}

    public function index(): Response
    {
        $projects = Project::query()->with(['status', 'serviceOrder:id,reference'])->latest()->get();
        $pmNames = Employee::query()->whereIn('id', $projects->pluck('pm_employee_id')->filter())->pluck('full_name', 'id');

        return Inertia::render('Admin/Project/Index', [
            'projects' => $projects->map(fn (Project $p): array => [
                'id' => $p->id,
                'reference' => $p->reference,
                'name' => $p->name,
                // (a project whose order is gone still has to open: the list must not break on it)
                'order' => data_get($p, 'serviceOrder.reference') ?? '—',
                'status' => data_get($p, 'status.name') ?? '—',
                'pm' => $pmNames[$p->pm_employee_id] ?? null,
                'progress' => $this->projects->progress($p),
                'risk' => app(ProjectRisk::class)->for($p),
                'due_on' => $p->due_on?->toDateString(),
            ])->all(),
            'orders' => ServiceOrder::withoutGlobalScopes()->whereNotIn('id', Project::withoutGlobalScopes()->select('service_order_id'))
                ->latest()->get(['id', 'reference'])->all(),
            'employees' => $this->employees(),
            'statuses' => ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->get(['id', 'name', 'is_finished']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'service_order_id' => ['required', 'string'],
            'name' => ['nullable', 'string', 'max:255'],
            'pm_employee_id' => ['nullable', 'integer'],
        ]);

        $order = ServiceOrder::withoutGlobalScopes()->findOrFail($validated['service_order_id']);
        $project = $this->projects->createFromOrder($order, $validated['name'] ?? null, $validated['pm_employee_id'] ?? null);

        return redirect()->route('admin.projects.show', $project->id)->with('success', trim('Project created. '.$this->projects->capacityWarning($project->pm_employee_id, $project->id)));
    }

    /**
     * @return array<string, mixed>
     */
    private function closureProps(Project $project, Admin $admin): array
    {
        $closure = app(Closure::class);
        $rule = $closure->rule($project);
        $at = $project->getAttribute('closed_at');

        return [
            'closed' => $at === null ? null : substr((string) $at, 0, 10).' by '.$project->getAttribute('closed_by_name'),
            'checks' => $closure->automatic($project),
            'items' => $rule['items'],
            'authority' => Closure::AUTHORITIES[$rule['authority']],
            'may_close' => $closure->mayClose($project, $admin),
            'super' => $admin->is_super_admin || $admin->full_access,
        ];
    }

    private function presales(Project $project, ?Admin $admin): ?string
    {
        if ($admin === null || ! $admin->canAccess('customer-conversations')) {
            return null;
        }

        $client = User::query()->where('company_id', $project->company_id)->whereIn('id', Conversation::query()->select('user_id'))->orderBy('id')->first();

        return $client === null ? null : url('/admin/customer-conversations').'?search='.urlencode($client->name);
    }

    public function show(Project $project): Response
    {
        $project->load(['status', 'serviceOrder:id,reference', 'subProjects.tasks.status']);
        $admin = auth('admin')->user();
        $employees = Employee::query()->pluck('full_name', 'id');

        $deadlines = app(Deadlines::class);
        $taskMoves = $deadlines->history('task', $project->subProjects->flatMap->tasks->pluck('id'));
        $projectMoves = $deadlines->history('project', [$project->id])[$project->id] ?? [];
        $assignments = app(Assignments::class);
        $assignMoves = $assignments->history('task', $project->subProjects->flatMap->tasks->pluck('id'));
        $pmMoves = $assignments->history('project_pm', [$project->id])[$project->id] ?? [];

        $me = $admin === null ? null : Employee::query()->where('admin_id', $admin->getKey())->value('id');
        app(ProjectRoom::class)->markRead($project->id, $me === null ? null : (int) $me, null);

        return Inertia::render('Admin/Project/Show', [
            // The chat with this client from before the order (COM-20).
            'presales' => $this->presales($project, $admin),
            'canTranslate' => AiSwitch::translationOn(),
            'project' => [
                'id' => $project->id,
                'reference' => $project->reference,
                'name' => $project->name,
                'order' => data_get($project, 'serviceOrder.reference') ?? '—',
                'status_id' => $project->status_id,
                'pm_employee_id' => $project->pm_employee_id,
                'due_on' => $project->due_on?->toDateString(),
                'original_due_on' => $project->getAttribute('original_due_on'),
                'due_moves' => $projectMoves,
                'pm_moves' => $pmMoves,
                'progress' => $this->projects->progress($project),
                'delivered' => $project->delivered_at === null ? null : "{$project->delivered_at->toDateString()} by {$project->delivered_by_name}",
            ],
            'room' => [
                'messages' => app(ProjectRoom::class)->messages($project->id, false, request()->query('room_q')),
                'members' => DB::table('project_room_members')->where('project_id', $project->id)->get()->map(fn ($m): array => [
                    'id' => $m->id,
                    'name' => $m->employee_id !== null ? ($employees[$m->employee_id] ?? '?') : (User::query()->whereKey($m->user_id)->value('name').' (client)'),
                ])->all(),
                'clients' => User::query()->where('company_id', $project->company_id)->orderBy('name')->get(['id', 'name']),
            ],
            'subProjects' => $project->subProjects->map(fn (SubProject $s): array => [
                'id' => $s->id,
                'name' => $s->name,
                'department_id' => $s->department_id,
                'approval' => $s->approval,
                'decided_by' => $s->decided_by_name,
                'can_decide' => $admin !== null && $s->approval === 'pending' && $this->projects->mayDecide($s, $admin),
                'tasks' => $s->tasks->map(fn (ProjectTask $t): array => [
                    'id' => $t->id,
                    'title' => $t->title,
                    'status_id' => $t->status_id,
                    'estimated_hours' => $t->estimated_hours,
                    'priority' => $t->getAttribute('priority'),
                    'due_on' => $t->due_on?->toDateString(),
                    'original_due_on' => $t->getAttribute('original_due_on'),
                    'due_moves' => $taskMoves[$t->id] ?? [],
                    'assign_moves' => $assignMoves[$t->id] ?? [],
                    'dependencies' => DB::table('project_task_dependencies')->join('project_tasks', 'project_tasks.id', '=', 'project_task_dependencies.depends_on_task_id')
                        ->where('project_task_dependencies.project_task_id', $t->id)->get(['project_tasks.id', 'project_tasks.title', 'project_task_dependencies.type'])
                        ->map(fn ($d): array => ['id' => $d->id, 'title' => $d->title, 'type' => $d->type])->all(),
                    'assignees' => collect($t->assigneeIds())->map(fn (int $id): array => ['id' => $id, 'name' => $employees[$id] ?? '?'])->all(),
                ])->all(),
            ])->all(),
            'allocation' => $this->allocationProps($project, $admin),
            'recovery' => $this->recoveryProps($project, $admin, $employees),
            'milestones' => $this->milestoneProps($project, $admin, $employees),
            'hold' => $this->holdProps($project, $admin),
            'review' => DB::table('project_reviews')->where('project_id', $project->id)->first(['rating', 'comment']),
            'risk' => app(ProjectRisk::class)->for($project) + ['can_explain' => AiSwitch::explanationsOn()],
            'deadlineRule' => $project->getAttribute('deadline_rule'),
            'clientWait' => ['since' => $project->getAttribute('waiting_on_client_since') ? substr((string) $project->getAttribute('waiting_on_client_since'), 0, 10) : null, 'for' => $project->getAttribute('waiting_for'), 'total_days' => (int) $project->getAttribute('client_wait_days')],
            'closure' => $admin === null ? null : $this->closureProps($project, $admin),
            'money' => $admin !== null && $admin->canAccess('expenses') ? $this->moneyProps($project, $admin) : null,
            'templates' => ProjectTemplate::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'deliverables' => Deliverable::where('project_id', $project->id)->with(['versions', 'subProject'])->orderBy('created_at')->get()->map(fn (Deliverable $d): array => [
                'id' => $d->id,
                'name' => $d->name,
                'sub_project_id' => $d->sub_project_id,
                'state' => $d->state(),
                'revisions' => $d->versions->where('client_decision', 'changes_requested')->count(),
                'included_revisions' => (int) $d->getAttribute('included_revisions'),
                'extra_revisions' => $d->getAttribute('extra_revisions'),
                'versions' => $d->versions->map(fn (DeliverableVersion $v): array => [
                    'id' => $v->id,
                    'version' => $v->version,
                    'file' => $v->original_name,
                    'uploaded_by' => $v->uploaded_by_name,
                    'review' => $v->review,
                    'review_note' => $v->review_note,
                    'client_decision' => $v->client_decision,
                    'client_note' => $v->client_note,
                    'revision_cause' => $v->getAttribute('revision_cause'),
                    'can_review' => $v->review === 'pending' && $admin !== null && ($d->subProject !== null ? $this->projects->mayDecide($d->subProject, $admin) : ($admin->is_super_admin || $admin->full_access)),
                ])->all(),
            ])->all(),
            'departments' => Department::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'employees' => $this->employees(),
            'statuses' => ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->get(['id', 'name', 'is_finished']),
        ]);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function allocationProps(Project $project, ?Admin $admin): ?array
    {
        $service = app(RevenueAllocations::class);

        if ($admin === null || ! $service->mayEdit($admin)) {
            return null;
        }

        $current = $service->current($project->id);

        return [
            'total' => (string) ($service->total($project) ?? ''),
            'version' => $current['version'] ?? null,
            'lines' => collect($current['lines'] ?? [])->map(fn ($l): array => ['sub_project_id' => $l->sub_project_id, 'mode' => $l->mode, 'value' => rtrim(rtrim((string) $l->value, '0'), '.'), 'amount' => $l->amount])->all(),
            'history' => $service->history($project->id),
        ];
    }

    public function saveAllocation(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate([
            'lines' => ['required', 'array', 'min:1', 'max:50'],
            'lines.*.sub_project_id' => ['required', 'string'],
            'lines.*.mode' => ['required', 'in:percent,amount'],
            'lines.*.value' => ['required', 'numeric', 'min:0', 'max:1000000000'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $version = app(RevenueAllocations::class)->save($project, $validated['lines'], $validated['reason'] ?? null, $request->user('admin'));

        return back()->with('success', "Revenue shares saved as version {$version}.");
    }

    /**
     * @param  Collection<int|string, string>  $employees
     * @return array{can_write: bool, plans: array<int, array<string, mixed>>}
     */
    private function recoveryProps(Project $project, ?Admin $admin, $employees): array
    {
        $service = app(RecoveryPlans::class);

        return [
            'can_write' => $admin !== null && $service->mayWrite($project, $admin),
            'plans' => ProjectRecoveryPlan::query()->where('project_id', $project->id)->with('actions')->latest()->get()->map(function (ProjectRecoveryPlan $plan) use ($service, $admin, $employees): array {
                $approval = $service->approvalFor($plan);
                $step = $approval?->steps()->where('status', ApprovalStep::PENDING)->first();

                return [
                    'id' => $plan->id,
                    'cause' => $plan->cause,
                    'new_target_on' => $plan->new_target_on?->toDateString(),
                    'extra_cost' => $plan->extra_cost,
                    'extra_hours' => $plan->extra_hours,
                    'status' => $plan->status,
                    'written_by' => $plan->written_by_name,
                    'can_decide' => $plan->status === 'pending' && $approval !== null && $step !== null && $admin !== null && $this->approvals->canDecide($approval, $step, $admin),
                    'can_apply' => $plan->status === 'approved' && $admin !== null && $service->mayApply($plan->project, $admin),
                    'can_tick' => $admin !== null && in_array($plan->status, ['pending', 'approved', 'applied'], true),
                    'actions' => $plan->actions->map(fn (ProjectRecoveryAction $a): array => [
                        'id' => $a->id,
                        'title' => $a->title,
                        'owner' => $a->owner_employee_id === null ? null : ($employees[$a->owner_employee_id] ?? null),
                        'due_on' => $a->due_on?->toDateString(),
                        'done' => $a->done_at !== null,
                    ])->all(),
                ];
            })->all(),
        ];
    }

    /**
     * @param  Collection<int|string, string>  $employees
     * @return array<int, array<string, mixed>>
     */
    private function milestoneProps(Project $project, ?Admin $admin, $employees): array
    {
        $service = app(Milestones::class);
        $changes = DB::table('project_milestone_changes')->whereIn('project_milestone_id', ProjectMilestone::query()->where('project_id', $project->id)->select('id'))
            ->orderBy('id')->get()->groupBy('project_milestone_id');

        return ProjectMilestone::query()->where('project_id', $project->id)->orderBy('sort_order')->orderBy('created_at')->get()->map(fn (ProjectMilestone $m): array => [
            'id' => $m->id,
            'sub_project_id' => $m->sub_project_id,
            'name' => $m->name,
            'due_on' => $m->due_on?->toDateString(),
            'original_due_on' => $m->original_due_on?->toDateString(),
            'owner_employee_id' => $m->owner_employee_id,
            'owner' => $m->owner_employee_id === null ? null : ($employees[$m->owner_employee_id] ?? null),
            'client_facing' => $m->client_facing,
            'status' => $m->status,
            'overdue' => $m->status === 'open' && $m->due_on !== null && $m->due_on->isPast() && ! $m->due_on->isToday(),
            'completed' => $m->completed_at === null ? null : "{$m->completed_at->toDateString()} by {$m->getAttribute('completed_by_name')}",
            'can_complete' => $admin !== null && $service->mayComplete($m, $admin),
            'changes' => ($changes[$m->id] ?? collect())->map(fn ($c): string => "{$c->from_due_on} → {$c->to_due_on}: {$c->reason} ({$c->changed_by_name})")->values()->all(),
        ])->all();
    }

    public function update(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'status_id' => ['sometimes', 'integer', 'exists:project_statuses,id'],
            'pm_employee_id' => ['nullable', 'integer'],
            'due_on' => ['nullable', 'date'],
            'deadline_rule' => ['sometimes', 'in:anyone,pm,super_admin'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);
        $admin = $request->user('admin');
        $isSuper = $admin->is_super_admin || $admin->full_access;

        // Only a Super Admin changes who may move the date, and the rule is kept for the date itself.
        abort_if(isset($validated['deadline_rule']) && ! $isSuper, 403);

        if (array_key_exists('due_on', $validated) && (string) $validated['due_on'] !== (string) $project->due_on?->toDateString()) {
            $isPm = $project->pm_employee_id !== null && Employee::query()->whereKey($project->pm_employee_id)->where('admin_id', $admin->getKey())->exists();

            $allowed = match ($project->getAttribute('deadline_rule')) {
                'super_admin' => $isSuper,
                'pm' => $isSuper || $isPm,
                default => true,
            };

            if (! $allowed) {
                return back()->withErrors(['due_on' => 'On this project, only '.($project->getAttribute('deadline_rule') === 'pm' ? 'the project manager or a Super Admin' : 'a Super Admin').' can change the due date.']);
            }
        }

        $reason = $validated['reason'] ?? null;
        unset($validated['reason']);

        if (array_key_exists('due_on', $validated)) {
            app(Deadlines::class)->change($project, $validated['due_on'], $reason, $admin->name);
            unset($validated['due_on']);
        }

        if (array_key_exists('pm_employee_id', $validated)) {
            app(Assignments::class)->changePm($project, $validated['pm_employee_id'] === null ? null : (int) $validated['pm_employee_id'], $reason, $admin->name);
            unset($validated['pm_employee_id']);
        }

        $project->update($validated);

        $warning = $request->has('pm_employee_id') ? $this->projects->capacityWarning($project->pm_employee_id, $project->id) : null;

        return back()->with('success', trim('Project saved. '.$warning));
    }

    public function storeSubProject(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate(['name' => ['required', 'string', 'max:255'], 'department_id' => ['required', 'integer']]);

        $this->projects->addSubProject($project, $validated['name'], $validated['department_id']);

        return back()->with('success', 'Sub-project added. Its Team Leader must approve it before work starts.');
    }

    public function decide(Request $request, SubProject $subProject): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'note' => ['nullable', 'string', 'max:255']]);

        $this->projects->decide($subProject, (bool) $validated['approve'], $validated['note'] ?? null, $request->user('admin'));

        return back()->with('success', $validated['approve'] ? 'Approved. Work can start.' : 'Rejected.');
    }

    public function storeTask(Request $request, SubProject $subProject): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'estimated_hours' => ['required', 'numeric', 'min:0.25', 'max:1000'],
            'due_on' => ['nullable', 'date'],
        ]);

        $this->projects->addTask($subProject, $validated['title'], (string) $validated['estimated_hours'], $validated['due_on'] ?? null);

        return back();
    }

    public function updateTask(Request $request, ProjectTask $task): RedirectResponse
    {
        $validated = $request->validate([
            'status_id' => ['sometimes', 'integer', 'exists:project_statuses,id'],
            'depends_on' => ['sometimes', 'string'],
            'dependency_type' => ['required_with:depends_on', 'string'],
            'remove_dependency' => ['sometimes', 'string'],
            'assignees' => ['sometimes', 'array'],
            'assignees.*' => ['integer'],
            'estimated_hours' => ['sometimes', 'numeric', 'min:0.25', 'max:1000'],
            'due_on' => ['nullable', 'date'],
            'priority' => ['sometimes', 'in:critical,high,medium,low'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        if (isset($validated['status_id'])) {
            $this->projects->setTaskStatus($task, (int) $validated['status_id']);
        }

        if (isset($validated['depends_on'])) {
            $this->projects->addDependency($task, $validated['depends_on'], $validated['dependency_type']);
        }

        if (isset($validated['remove_dependency'])) {
            $this->projects->removeDependency($task, $validated['remove_dependency']);
        }

        if (isset($validated['assignees'])) {
            app(Assignments::class)->changeTask($task, $validated['assignees'], $validated['reason'] ?? null, $request->user('admin')->name);
        }

        $task->update(collect($validated)->only(['estimated_hours', 'priority'])->all());

        if (array_key_exists('due_on', $validated)) {
            app(Deadlines::class)->change($task, $validated['due_on'], $validated['reason'] ?? null, $request->user('admin')->name);
        }

        return back();
    }

    public function destroyTask(ProjectTask $task): RedirectResponse
    {
        $task->delete();

        return back();
    }

    public function requestHold(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'max:500']]);

        $this->projects->requestHold($project, $validated['reason'], $request->user('admin'));

        return back()->with('success', 'Hold requested. A Super Admin must approve it.');
    }

    public function decideHold(Request $request, ProjectHold $hold): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'comment' => ['nullable', 'string', 'max:255']]);
        $approval = ApprovalRequest::query()->where('subject_type', $hold->getMorphClass())->where('subject_id', $hold->id)->latest()->firstOrFail();
        $step = $approval->steps()->where('status', ApprovalStep::PENDING)->first();
        $admin = $request->user('admin');

        abort_unless($step !== null && $this->approvals->canDecide($approval, $step, $admin), 403);

        $validated['approve']
            ? $this->approvals->approve($approval, $admin, $validated['comment'] ?? null)
            : $this->approvals->reject($approval, $admin, $validated['comment'] ?? null);

        $this->projects->syncHold($hold);

        return back()->with('success', $validated['approve'] ? 'Hold approved. The project is on hold.' : 'Hold rejected.');
    }

    public function endHold(ProjectHold $hold): RedirectResponse
    {
        $this->projects->endHold($hold);

        return back()->with('success', 'Hold ended. Deadlines moved later by the days it lasted.');
    }

    /**
     * @return array<string, mixed>|null
     */
    private function holdProps(Project $project, ?Admin $admin): ?array
    {
        $hold = ProjectHold::query()->where('project_id', $project->id)->whereIn('status', ['requested', 'active'])->latest()->first();

        if ($hold === null) {
            return null;
        }

        $approval = ApprovalRequest::query()->where('subject_type', $hold->getMorphClass())->where('subject_id', $hold->id)->latest()->first();
        $step = $approval?->steps()->where('status', ApprovalStep::PENDING)->first();

        return [
            'id' => $hold->id,
            'status' => $hold->status,
            'reason' => $hold->reason,
            'requested_by' => $hold->requested_by_name,
            'started_on' => $hold->started_on?->toDateString(),
            'can_decide' => $hold->status === 'requested' && $step !== null && $admin !== null && $this->approvals->canDecide($approval, $step, $admin),
        ];
    }

    public function explainRisk(Project $project): JsonResponse
    {
        $text = app(ProjectRisk::class)->explain(app(ProjectRisk::class)->for($project));

        return response()->json(['text' => $text ?? 'No explanation is available right now.']);
    }

    public function startClientWait(Request $request, Project $project): RedirectResponse
    {
        $this->projects->startClientWait($project, $request->validate(['what' => ['required', 'string', 'max:255']])['what']);

        return back()->with('success', 'Marked as waiting for the client. They will be reminded.');
    }

    public function endClientWait(Project $project): RedirectResponse
    {
        $days = $this->projects->endClientWait($project);

        return back()->with('success', $days > 0 ? "Back to work. Deadlines moved {$days} day(s) later." : 'Back to work.');
    }

    public function setBudget(Request $request, Project $project, Budgets $budgets): RedirectResponse
    {
        abort_unless($request->user('admin')->canAccess('expenses'), 403);
        $validated = $request->validate(['budget' => ['required', 'numeric', 'min:0', 'max:1000000000']]);

        $budgets->setBudget($project, (string) $validated['budget']);

        return back()->with('success', 'Budget set.');
    }

    public function requestBudget(Request $request, Project $project, Budgets $budgets): RedirectResponse
    {
        abort_unless($request->user('admin')->canAccess('expenses'), 403);
        $validated = $request->validate(['extra' => ['required', 'numeric', 'min:1', 'max:1000000000'], 'reason' => ['required', 'string', 'max:255']]);

        $budgets->requestExtra($project, (string) $validated['extra'], $validated['reason'], $request->user('admin'));

        return back()->with('success', 'Sent to a Super Admin.');
    }

    public function decideBudget(Request $request, ProjectBudgetRequest $budgetRequest, Budgets $budgets): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean']]);

        $budgets->decide($budgetRequest, (bool) $validated['approve'], $request->user('admin'));

        return back()->with('success', 'Done.');
    }

    /**
     * @return array<string, mixed>
     */
    private function moneyProps(Project $project, Admin $admin): array
    {
        $budgets = app(Budgets::class);
        $waiting = ProjectBudgetRequest::query()->where('project_id', $project->id)->where('status', 'pending')->first();

        return $budgets->summary($project) + [
            'waiting' => $waiting === null ? null : ['id' => $waiting->id, 'extra' => $waiting->extra, 'reason' => $waiting->reason, 'can_decide' => $budgets->mayDecide($waiting, $admin)],
        ];
    }

    public function deliver(Request $request, Project $project): RedirectResponse
    {
        $this->projects->markDelivered($project, $request->user('admin'));

        return back()->with('success', 'Marked as delivered.');
    }

    public function storeStatus(Request $request): RedirectResponse
    {
        $validated = $request->validate(['name' => ['required', 'string', 'max:60'], 'is_finished' => ['sometimes', 'boolean']]);

        ProjectStatus::create($validated + ['sort_order' => (int) ProjectStatus::max('sort_order') + 1]);

        return back()->with('success', 'Status added.');
    }

    public function updateStatus(Request $request, ProjectStatus $status): RedirectResponse
    {
        $status->update($request->validate(['name' => ['required', 'string', 'max:60'], 'is_finished' => ['sometimes', 'boolean']]));

        return back()->with('success', 'Status saved.');
    }

    public function destroyStatus(ProjectStatus $status): RedirectResponse
    {
        $inUse = Project::withoutGlobalScopes()->where('status_id', $status->id)->exists() || ProjectTask::where('status_id', $status->id)->exists();

        if ($inUse || ProjectStatus::count() <= 1) {
            return back()->with('error', 'This status is in use, or is the last one, so it cannot be removed.');
        }

        $status->delete();

        return back()->with('success', 'Status removed.');
    }

    /**
     * @return array<int, array{id: int, name: string}>
     */
    private function employees(): array
    {
        return Employee::query()->where('status', 'active')->orderBy('full_name')->get(['id', 'full_name'])
            ->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name])->all();
    }
}
