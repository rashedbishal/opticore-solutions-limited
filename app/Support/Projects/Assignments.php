<?php

namespace App\Support\Projects;

use App\Models\Department;
use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectTask;
use App\Support\Orders\OrderNotifications;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Every change of who does a task, or who manages a project, goes through
 * here: old and new person, who changed it, when and why are kept; the old
 * person, the new person and the Team Leader are told. Giving a task its first
 * people needs no reason; changing it after that does.
 */
class Assignments
{
    public function __construct(private readonly Projects $projects, private readonly OrderNotifications $notifications) {}

    /**
     * @param  array<int, int>  $newIds
     */
    public function changeTask(ProjectTask $task, array $newIds, ?string $reason, string $byName): bool
    {
        $old = array_map('intval', $task->assigneeIds());
        $new = array_values(array_unique(array_map('intval', $newIds)));

        if ($this->same($old, $new)) {
            return false;
        }

        $this->needReason($old !== [], $reason);

        DB::transaction(function () use ($task, $old, $new, $reason, $byName): void {
            $this->projects->assign($task, $new);
            $this->log('task', $task->id, $old, $new, $reason, $byName);
        });

        $department = $task->subProject->department_id;
        $leader = Department::query()->whereKey($department)->value('team_leader_employee_id');
        $this->tell(array_filter([...$old, ...$new, $leader]), "Task reassigned: {$task->title}", 'A task changed hands', ["\"{$task->title}\" was changed by {$byName}.", 'Now: '.$this->names($new).'.', $reason ? "Why: {$reason}" : null], route('staff.tasks'));

        return true;
    }

    public function changePm(Project $project, ?int $newPm, ?string $reason, string $byName): bool
    {
        $old = $project->pm_employee_id === null ? [] : [(int) $project->pm_employee_id];
        $new = $newPm === null ? [] : [$newPm];

        if ($this->same($old, $new)) {
            return false;
        }

        $this->needReason($old !== [], $reason);

        DB::transaction(function () use ($project, $old, $new, $newPm, $reason, $byName): void {
            $project->update(['pm_employee_id' => $newPm]);
            $this->log('project_pm', $project->id, $old, $new, $reason, $byName);
        });

        $leaders = Department::query()->whereIn('id', DB::table('sub_projects')->where('project_id', $project->id)->pluck('department_id'))->pluck('team_leader_employee_id')->filter()->all();
        $this->tell(array_filter([...$old, ...$new, ...$leaders]), "Project manager changed: {$project->reference}", 'A project has a new manager', ["{$byName} changed the project manager of {$project->reference}.", 'Now: '.($this->names($new) ?: 'nobody').'.', $reason ? "Why: {$reason}" : null], route('admin.projects.show', $project->id));

        return true;
    }

    /**
     * @param  iterable<mixed>  $ids
     * @return array<string, array<int, string>> subject id => lines, oldest first
     */
    public function history(string $type, iterable $ids): array
    {
        return DB::table('assignment_changes')->where('subject_type', $type)->whereIn('subject_id', collect($ids)->all())->orderBy('id')->get()
            ->groupBy('subject_id')
            ->map(fn ($rows) => $rows->map(fn ($c): string => ($c->from_names ?: 'nobody').' → '.($c->to_names ?: 'nobody').($c->reason ? ": {$c->reason}" : '')." ({$c->changed_by_name}, ".substr((string) $c->created_at, 0, 10).')')->values()->all())
            ->all();
    }

    /**
     * @param  array<int, int>  $a
     * @param  array<int, int>  $b
     */
    private function same(array $a, array $b): bool
    {
        sort($a);
        sort($b);

        return $a === $b;
    }

    private function needReason(bool $hadSomeone, ?string $reason): void
    {
        if ($hadSomeone && ($reason === null || trim($reason) === '')) {
            throw ValidationException::withMessages(['reason' => 'Say why this is changing.']);
        }
    }

    /**
     * @param  array<int, int>  $from
     * @param  array<int, int>  $to
     */
    private function log(string $type, string $id, array $from, array $to, ?string $reason, string $by): void
    {
        DB::table('assignment_changes')->insert([
            'subject_type' => $type, 'subject_id' => $id,
            'from_employee_ids' => json_encode($from), 'to_employee_ids' => json_encode($to),
            'from_names' => $this->names($from) ?: null, 'to_names' => $this->names($to) ?: null,
            'reason' => $reason, 'changed_by_name' => $by, 'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    /**
     * @param  array<int, int>  $ids
     */
    private function names(array $ids): string
    {
        return Employee::query()->whereIn('id', $ids)->orderBy('full_name')->pluck('full_name')->implode(', ');
    }

    /**
     * @param  array<int, int|null>  $employeeIds
     * @param  array<int, string|null>  $lines
     */
    private function tell(array $employeeIds, string $subject, string $headline, array $lines, string $url): void
    {
        Employee::query()->whereIn('id', array_unique($employeeIds))->with('account')->get()->each(function (Employee $e) use ($subject, $headline, $lines, $url): void {
            if ($e->account !== null) {
                $this->notifications->toStaff($e->account, $subject, $headline, array_values(array_filter($lines)), 'Open it', $url);
            }
        });
    }
}
