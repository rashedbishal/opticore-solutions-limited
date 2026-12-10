<?php

namespace App\Support\Projects;

use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\ProjectTemplate;
use Illuminate\Support\Facades\DB;

/**
 * What applying a template would do today: each step's due date and who would
 * get it, with anything worth a warning. The trial run shows this (TPL-03) and
 * applying the template follows it, so the two cannot disagree.
 */
class TemplatePlan
{
    /**
     * @return array<int, array{position: int, title: string, hours: string, due_on: string|null, assignee_id: int|null, assignee: string|null, after: int|null, warnings: array<int, string>}>
     */
    public function for(ProjectTemplate $template): array
    {
        $team = Employee::query()->where('department_id', $template->department_id)->where('status', 'active')->orderBy('full_name')->get();
        $load = DB::table('project_task_assignees')
            ->join('project_tasks', 'project_tasks.id', '=', 'project_task_assignees.project_task_id')
            ->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
            ->where('project_statuses.is_finished', false)
            ->groupBy('project_task_assignees.employee_id')
            ->selectRaw('project_task_assignees.employee_id as id, sum(project_tasks.estimated_hours) as hours')
            ->pluck('hours', 'id')->map(fn ($hours): float => (float) $hours)->all();
        $plan = [];

        foreach ($template->tasks as $row) {
            $due = $row->due_offset_days === null ? null : now()->addDays($row->due_offset_days)->toDateString();
            $day = $due ?? now()->toDateString();
            $warnings = [];
            $person = null;

            if ($row->default_assignee_employee_id !== null) {
                $person = Employee::query()->where('status', 'active')->find($row->default_assignee_employee_id);

                if ($person === null) {
                    $warnings[] = 'The usual person is no longer active.';
                } elseif ($this->onLeave($person->id, $day)) {
                    $warnings[] = "{$person->full_name} is on leave around then.";
                    $person = $row->auto_assign ? null : $person;
                }
            }

            if ($person === null && $row->auto_assign) {
                // The qualified colleague with the fewest unfinished hours.
                $person = $team->filter(fn (Employee $e): bool => ($row->min_level === null || $e->skill_level >= $row->min_level) && ! $this->onLeave($e->id, $day))
                    ->sortBy(fn (Employee $e): float => $load[$e->id] ?? 0.0)->first();

                if ($person === null) {
                    $warnings[] = 'Nobody qualified is free; the Team Leader assigns.';
                }
            }

            if ($person !== null) {
                $load[$person->id] = ($load[$person->id] ?? 0.0) + (float) $row->estimated_hours;
            }

            $plan[] = [
                'position' => $row->position,
                'title' => $row->title,
                'hours' => (string) $row->estimated_hours,
                'due_on' => $due,
                'assignee_id' => $person?->id,
                'assignee' => $person?->full_name,
                'after' => $row->depends_on_position,
                'warnings' => $warnings,
            ];
        }

        return $plan;
    }

    private function onLeave(int $employeeId, string $date): bool
    {
        return LeaveRequest::query()->where('employee_id', $employeeId)->whereIn('status', ['approved', 'cancel_requested'])
            ->whereDate('from_date', '<=', $date)->whereDate('to_date', '>=', $date)->exists();
    }
}
