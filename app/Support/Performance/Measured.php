<?php

namespace App\Support\Performance;

use App\Models\AttendanceRecord;
use App\Models\DeliverableVersion;
use App\Models\Employee;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * A suggested score out of 10 from the month's records. The person scoring sees
 * it filled in and may change it.
 */
class Measured
{
    public const SOURCES = ['manual' => 'Scored by a person', 'on_time_tasks' => 'Tasks finished', 'punctuality' => 'Punctuality', 'quality' => 'Work without revisions caused by us'];

    public static function score(string $source, Employee $employee, string $period): ?float
    {
        $start = CarbonImmutable::parse("{$period}-01");
        $end = $start->endOfMonth();

        if ($source === 'on_time_tasks') {
            // Of their tasks due this month, the share that are finished.
            $tasks = DB::table('project_tasks')
                ->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
                ->whereIn('project_tasks.id', DB::table('project_task_assignees')->where('employee_id', $employee->id)->pluck('project_task_id'))
                ->whereBetween('project_tasks.due_on', [$start->toDateString(), $end->toDateString()])
                ->get(['project_statuses.is_finished']);

            return $tasks->isEmpty() ? null : round($tasks->where('is_finished', true)->count() / $tasks->count() * 10, 1);
        }

        if ($source === 'quality') {
            // Of the files they sent out this month, the share not sent back because of our own error.
            // A client changing their mind does not count (PERF-06).
            $versions = DeliverableVersion::query()->where('uploaded_by_admin_id', $employee->admin_id)->whereNotNull('released_at')->whereBetween('created_at', [$start, $end])->get();

            return $versions->isEmpty() ? null : round($versions->filter(fn (DeliverableVersion $v): bool => $v->getAttribute('revision_cause') !== 'our_error')->count() / $versions->count() * 10, 1);
        }

        if ($source === 'punctuality') {
            $days = AttendanceRecord::query()->where('employee_id', $employee->id)->where('is_off_day', false)->whereBetween('work_date', [$start, $end])->get();

            return $days->isEmpty() ? null : round($days->where('late_minutes', 0)->count() / $days->count() * 10, 1);
        }

        return null;
    }
}
