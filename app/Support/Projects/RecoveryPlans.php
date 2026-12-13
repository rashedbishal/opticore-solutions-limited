<?php

namespace App\Support\Projects;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectRecoveryAction;
use App\Models\ProjectRecoveryPlan;
use App\Models\SubProject;
use App\Support\Approvals\ApprovalEngine;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A recovery plan for a slipping project. A Team Leader of one of the
 * project's departments (or a Super Admin) writes it. A new date or extra cost
 * needs a Super Admin; a plan that only moves work needs another Team Leader
 * on the project. Approving it changes nothing by itself: the Project Manager
 * applies the new date afterwards, which logs the move and keeps the first date.
 */
class RecoveryPlans
{
    public function __construct(private readonly ApprovalEngine $approvals) {}

    public function mayWrite(Project $project, Admin $admin): bool
    {
        return $admin->is_super_admin || $admin->full_access
            || in_array($admin->getKey(), $this->teamLeaderAdminIds($project), true);
    }

    /**
     * @param  array<int, array{title: string, owner_employee_id?: int|null, due_on?: string|null}>  $actions
     */
    public function submit(Project $project, Admin $by, string $cause, ?string $newTarget, ?string $extraCost, ?string $extraHours, array $actions): ProjectRecoveryPlan
    {
        if (! $this->mayWrite($project, $by)) {
            throw ValidationException::withMessages(['plan' => "Only a Team Leader of one of this project's departments or a Super Admin can write a recovery plan."]);
        }

        if (ProjectRecoveryPlan::query()->where('project_id', $project->id)->whereIn('status', ['pending', 'approved'])->exists()) {
            throw ValidationException::withMessages(['plan' => 'This project already has a plan waiting for a decision or for its new date to be applied.']);
        }

        if ($actions === []) {
            throw ValidationException::withMessages(['actions' => 'Add at least one action.']);
        }

        return DB::transaction(function () use ($project, $by, $cause, $newTarget, $extraCost, $extraHours, $actions): ProjectRecoveryPlan {
            $plan = ProjectRecoveryPlan::create([
                'project_id' => $project->id, 'cause' => $cause, 'new_target_on' => $newTarget,
                'extra_cost' => $extraCost, 'extra_hours' => $extraHours,
                'written_by_admin_id' => $by->getKey(), 'written_by_name' => $by->name,
            ]);

            foreach ($actions as $action) {
                $plan->actions()->create(['title' => $action['title'], 'owner_employee_id' => $action['owner_employee_id'] ?? null, 'due_on' => $action['due_on'] ?? null]);
            }

            $this->approvals->request($plan, 'project_recovery', $by, [$this->ruleFor($project, $plan, $by)], "Recovery plan {$project->reference}: {$cause}");

            return $plan->refresh();
        });
    }

    /**
     * Approver by impact: a new date or extra cost goes to a Super Admin; work
     * that only moves around goes to another Team Leader on the project (the
     * engine falls back to Super Admins when nobody else is eligible).
     */
    private function ruleFor(Project $project, ProjectRecoveryPlan $plan, Admin $by): string
    {
        if ($plan->new_target_on !== null || (float) $plan->extra_cost > 0) {
            return 'super_admin';
        }

        $other = collect($this->teamLeaderAdminIds($project))->reject(fn (int $id): bool => $id === $by->getKey())->first();

        return $other === null ? 'super_admin' : "admin:{$other}";
    }

    public function sync(ProjectRecoveryPlan $plan): ProjectRecoveryPlan
    {
        if ($plan->status !== 'pending') {
            return $plan;
        }

        $approval = $this->approvalFor($plan);

        if ($approval?->status === ApprovalRequest::APPROVED) {
            $plan->update(['status' => 'approved']);
        } elseif ($approval?->status === ApprovalRequest::REJECTED || $approval?->status === ApprovalRequest::CANCELLED) {
            $plan->update(['status' => 'rejected']);
        }

        return $plan;
    }

    public function approvalFor(ProjectRecoveryPlan $plan): ?ApprovalRequest
    {
        return ApprovalRequest::query()->where('subject_type', $plan->getMorphClass())->where('subject_id', $plan->id)->latest()->first();
    }

    /**
     * Only the Project Manager or a Super Admin applies the date, and the
     * project's own rule about who may move its date still holds.
     */
    public function mayApply(Project $project, Admin $admin): bool
    {
        $super = $admin->is_super_admin || $admin->full_access;
        $isPm = $project->pm_employee_id !== null && Employee::query()->whereKey($project->pm_employee_id)->where('admin_id', $admin->getKey())->exists();

        return $super || ($isPm && $project->getAttribute('deadline_rule') !== 'super_admin');
    }

    public function apply(ProjectRecoveryPlan $plan, Admin $by): ProjectRecoveryPlan
    {
        $project = $plan->project;

        if ($plan->status !== 'approved') {
            throw ValidationException::withMessages(['plan' => 'Only an approved plan can be applied.']);
        }

        if (! $this->mayApply($project, $by)) {
            throw ValidationException::withMessages(['plan' => 'Only the Project Manager or a Super Admin can apply the new date.']);
        }

        DB::transaction(function () use ($plan, $project, $by): void {
            if ($plan->new_target_on !== null) {
                app(Deadlines::class)->change($project, $plan->new_target_on->toDateString(), 'Recovery plan: '.$plan->cause, $by->name, 'recovery');
            }

            $plan->update(['status' => 'applied', 'applied_at' => now()]);
        });

        return $plan;
    }

    public function tick(ProjectRecoveryAction $action, bool $done, Admin $by): void
    {
        $plan = $action->plan;
        $mine = $action->owner_employee_id !== null && Employee::query()->whereKey($action->owner_employee_id)->where('admin_id', $by->getKey())->exists();

        if (! $mine && ! $this->mayWrite($plan->project, $by) && ! $this->mayApply($plan->project, $by)) {
            throw ValidationException::withMessages(['plan' => 'Only the action owner, the plan writer or a manager can tick this.']);
        }

        $action->update(['done_at' => $done ? now() : null]);
    }

    /**
     * @return array<int, int>
     */
    private function teamLeaderAdminIds(Project $project): array
    {
        // Departments live in the admin database, sub-projects in the main one: no joined subquery.
        $leaders = Department::query()->whereIn('id', SubProject::query()->where('project_id', $project->id)->pluck('department_id'))->pluck('team_leader_employee_id')->filter();

        return Employee::query()->whereIn('id', $leaders)->whereNotNull('admin_id')->pluck('admin_id')->map(fn ($id): int => (int) $id)->unique()->values()->all();
    }
}
