<?php

namespace App\Support\Deferred;

use App\Models\Department;
use App\Models\Employee;
use App\Support\Orders\OrderNotifications;
use Illuminate\Support\Facades\DB;

/**
 * When someone leaves (an admin-database change), their open project tasks and
 * room places in the main database are released, and their Team Leader is told.
 */
class StaffLeftCleanup implements DeferredHandler
{
    public function handle(array $payload): void
    {
        $employee = Employee::query()->withTrashed()->find($payload['employee_id'] ?? null);

        if ($employee === null) {
            return;
        }

        $open = DB::table('project_task_assignees')
            ->join('project_tasks', 'project_tasks.id', '=', 'project_task_assignees.project_task_id')
            ->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
            ->where('project_task_assignees.employee_id', $employee->id)->where('project_statuses.is_finished', false)
            ->get(['project_tasks.id', 'project_tasks.title']);

        DB::table('project_task_assignees')->where('employee_id', $employee->id)->whereIn('project_task_id', $open->pluck('id'))->delete();
        DB::table('project_room_members')->where('employee_id', $employee->id)->delete();

        $leader = Department::query()->with('teamLeader.account')->find($employee->department_id)?->teamLeader?->account;

        if ($open->isNotEmpty() && $leader !== null) {
            app(OrderNotifications::class)->toStaff($leader, "{$employee->full_name} has left: {$open->count()} task(s) need someone", 'Tasks need a new person', $open->take(10)->pluck('title')->map(fn ($t): string => "Unassigned: {$t}")->all(), 'Open tasks', route('staff.tasks'));
        }
    }
}
