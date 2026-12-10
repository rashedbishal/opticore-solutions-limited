<?php

namespace App\Support\Projects;

use App\Models\Admin;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\ProjectTask;
use App\Models\ServiceOrder;
use App\Models\SubProject;
use App\Support\DocumentNumbers;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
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
    public function createFromOrder(ServiceOrder $order, ?string $name, ?int $pmEmployeeId): Project
    {
        if (Project::withoutGlobalScopes()->where('service_order_id', $order->id)->exists()) {
            throw ValidationException::withMessages(['order' => 'This order already has a project.']);
        }

        $first = ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->first()
            ?? throw ValidationException::withMessages(['order' => 'Add at least one project status first.']);

        /** @var Project */
        return DocumentNumbers::create(Project::class, 'PRJ', [
            'company_id' => $order->company_id,
            'service_order_id' => $order->id,
            'name' => $name ?: "Project for {$order->reference}",
            'status_id' => $first->id,
            'pm_employee_id' => $pmEmployeeId,
        ]);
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

        if ($statusId !== $first && ! $task->subProject->isApproved()) {
            throw ValidationException::withMessages(['status_id' => 'Work can start once the Team Leader approves this sub-project.']);
        }

        $task->update(['status_id' => ProjectStatus::query()->findOrFail($statusId)->id]);

        return $task;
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
