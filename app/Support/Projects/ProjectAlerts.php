<?php

namespace App\Support\Projects;

use App\Models\Admin;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Project;
use App\Models\SubProject;
use App\Support\AgencySettings;
use App\Support\Orders\OrderNotifications;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Automatic project alerts (PRJ-21). Each alert goes out once. Projects that
 * are on hold are left alone. Timings come from config/projects.php.
 */
class ProjectAlerts
{
    public function __construct(private readonly OrderNotifications $notifications) {}

    /**
     * @return int how many alert emails were sent
     */
    public function run(): int
    {
        return $this->dueSoon() + $this->overdue() + $this->waitingApproval() + $this->projectsOverdue();
    }

    /**
     * Critical and high priority tasks get their own, earlier timings; the rest
     * (medium, low) use the usual ones.
     *
     * @return array<string, array{0: callable(Builder): mixed, 1: string}>
     */
    private function groups(string $base): array
    {
        $only = fn (string $priority) => fn ($q) => $q->where('project_tasks.priority', $priority);

        return [
            'critical' => [$only('critical'), "{$base}_critical"],
            'high' => [$only('high'), "{$base}_high"],
            'normal' => [fn ($q) => $q->whereNotIn('project_tasks.priority', ['critical', 'high']), $base],
        ];
    }

    private function dueSoon(): int
    {
        $sent = 0;

        foreach ($this->groups('projects.alerts.due_soon_days') as [$filter, $setting]) {
            $limit = now()->addDays(AgencySettings::int($setting))->toDateString();

            $sent += $this->eachTask(function ($q) use ($filter, $limit): void {
                $q->whereBetween('project_tasks.due_on', [now()->toDateString(), $limit]);
                $filter($q);
            }, 'task_due_soon', function ($task): int {
                $to = $this->assignees($task->id);

                return $this->notify($to, "Task due soon: {$task->title}", 'A task is due soon', ["\"{$task->title}\" in {$task->project_reference} is due on {$task->due_on}."], $task->project_id);
            });
        }

        return $sent;
    }

    private function overdue(): int
    {
        $sent = $this->eachTask(fn ($q) => $q->where('project_tasks.due_on', '<', now()->toDateString()), 'task_overdue', function ($task): int {
            $to = $this->assignees($task->id)->merge($this->teamLeader($task->department_id));

            return $this->notify($to, "Task overdue: {$task->title}", 'A task is overdue', ["\"{$task->title}\" in {$task->project_reference} was due on {$task->due_on}."], $task->project_id);
        });

        foreach ($this->groups('projects.alerts.overdue_escalate_after_days') as [$filter, $setting]) {
            $cutoff = now()->subDays(AgencySettings::int($setting))->toDateString();

            $sent += $this->eachTask(function ($q) use ($filter, $cutoff): void {
                $q->where('project_tasks.due_on', '<=', $cutoff);
                $filter($q);
            }, 'task_overdue_escalated', function ($task): int {
                $to = $this->projectManager($task->pm_employee_id)->merge($this->superAdmins());

                return $this->notify($to, "Still late: {$task->title}", 'A task is still late', ["\"{$task->title}\" in {$task->project_reference} was due on {$task->due_on} and is still not finished."], $task->project_id);
            });
        }

        return $sent;
    }

    private function waitingApproval(): int
    {
        $sent = 0;

        foreach ([['sub_waiting', 'approval_reminder_days'], ['sub_waiting_escalated', 'approval_escalate_days']] as [$kind, $setting]) {
            $cutoff = now()->subDays(AgencySettings::int("projects.alerts.{$setting}"));

            SubProject::query()->where('approval', 'pending')->where('created_at', '<=', $cutoff)->with('project')->get()
                ->each(function (SubProject $sub) use ($kind, &$sent): void {
                    if ($this->onHold($sub->project_id) || ! $this->claim($kind, $sub->id)) {
                        return;
                    }

                    $to = $kind === 'sub_waiting' ? $this->teamLeader($sub->department_id) : $this->superAdmins();
                    $sent += $this->notify($to, "Waiting for approval: {$sub->name}", 'A sub-project is waiting for approval', ["\"{$sub->name}\" in {$sub->project->reference} has been waiting for approval. Work cannot start until it is approved."], $sub->project_id);
                });
        }

        return $sent;
    }

    private function projectsOverdue(): int
    {
        $sent = 0;

        Project::withoutGlobalScopes()->whereNotNull('due_on')->where('due_on', '<', now()->toDateString())
            ->whereHas('status', fn ($q) => $q->where('is_finished', false))->get()
            ->each(function (Project $project) use (&$sent): void {
                if ($this->onHold($project->id) || ! $this->claim('project_overdue', $project->id)) {
                    return;
                }

                $to = $this->projectManager($project->pm_employee_id)->merge($this->superAdmins());
                $sent += $this->notify($to, "Project overdue: {$project->reference}", 'A project is overdue', ["{$project->name} ({$project->reference}) was due on {$project->due_on->format('d M Y')}."], $project->id);
            });

        return $sent;
    }

    /**
     * Unfinished tasks of approved sub-projects, not on hold, one alert each.
     *
     * @param  callable(Builder): mixed  $when
     * @param  callable(object): int  $send
     */
    private function eachTask(callable $when, string $kind, callable $send): int
    {
        $query = DB::table('project_tasks')
            ->join('sub_projects', 'sub_projects.id', '=', 'project_tasks.sub_project_id')
            ->join('projects', 'projects.id', '=', 'sub_projects.project_id')
            ->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
            ->where('sub_projects.approval', 'approved')->where('project_statuses.is_finished', false)
            ->whereNotNull('project_tasks.due_on');
        $when($query);

        $sent = 0;

        foreach ($query->get(['project_tasks.id', 'project_tasks.title', 'project_tasks.due_on', 'sub_projects.department_id', 'projects.id as project_id', 'projects.reference as project_reference', 'projects.pm_employee_id']) as $task) {
            if ($this->onHold($task->project_id) || ! $this->claim($kind, $task->id)) {
                continue;
            }

            $sent += $send($task);
        }

        return $sent;
    }

    private function onHold(string $projectId): bool
    {
        return DB::table('project_holds')->where('project_id', $projectId)->where('status', 'active')->exists();
    }

    /** True the first time only. */
    private function claim(string $kind, string $subjectId): bool
    {
        return DB::table('project_alert_log')->insertOrIgnore(['kind' => $kind, 'subject_id' => $subjectId, 'sent_at' => now()]) === 1;
    }

    /**
     * @param  Collection<int, Admin>  $to
     * @param  array<int, string>  $lines
     */
    private function notify(Collection $to, string $subject, string $headline, array $lines, string $projectId): int
    {
        $sent = 0;

        foreach ($to->unique(fn (Admin $a) => $a->getKey()) as $admin) {
            $this->notifications->toStaff($admin, $subject, $headline, $lines, 'Open the project', route('admin.projects.show', $projectId));
            $sent++;
        }

        return $sent;
    }

    /**
     * @return Collection<int, Admin>
     */
    private function assignees(string $taskId): Collection
    {
        $ids = DB::table('project_task_assignees')->where('project_task_id', $taskId)->pluck('employee_id');

        return Employee::query()->whereIn('id', $ids)->where('status', '!=', 'former')->with('account')->get()->map(fn (Employee $e) => $e->account)->filter()->values();
    }

    /**
     * @return Collection<int, Admin>
     */
    private function teamLeader(int $departmentId): Collection
    {
        $id = Department::query()->whereKey($departmentId)->value('team_leader_employee_id');

        return $this->projectManager($id);
    }

    /**
     * @return Collection<int, Admin>
     */
    private function projectManager(?int $employeeId): Collection
    {
        $admin = $employeeId === null ? null : Employee::query()->with('account')->find($employeeId)?->account;

        return collect($admin ? [$admin] : []);
    }

    /**
     * @return Collection<int, Admin>
     */
    private function superAdmins(): Collection
    {
        return Admin::query()->where('full_access', true)->get();
    }
}
