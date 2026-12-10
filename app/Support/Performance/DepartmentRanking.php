<?php

namespace App\Support\Performance;

use App\Models\Admin;
use App\Models\Department;
use App\Models\DepartmentScore;
use App\Models\Evaluation;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Which department did best in a month. HR's mark decides the order; the
 * measured figures beside it are there to help HR judge.
 */
class DepartmentRanking
{
    /**
     * @return array<int, array<string, mixed>> best first, unscored departments last
     */
    public function for(string $period): array
    {
        $start = CarbonImmutable::parse("{$period}-01");
        $scores = DepartmentScore::query()->where('period', $period)->get()->keyBy('department_id');
        $tasks = DB::table('project_tasks')
            ->join('sub_projects', 'sub_projects.id', '=', 'project_tasks.sub_project_id')
            ->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
            ->whereBetween('project_tasks.due_on', [$start->toDateString(), $start->endOfMonth()->toDateString()])
            ->groupBy('sub_projects.department_id')
            ->selectRaw('sub_projects.department_id as id, count(*) as total, count(*) filter (where project_statuses.is_finished) as done')
            ->get()->keyBy('id');
        $averages = Evaluation::query()->with('employee')->where('period', $period)->whereIn('status', ['submitted', 'published'])->get()
            ->groupBy(fn (Evaluation $e): int => $e->employee->department_id)
            ->map(fn ($group): float => round((float) $group->avg('total_score'), 2));

        $rows = Department::query()->where('is_active', true)->orderBy('name')->get()->map(fn (Department $d): array => [
            'department_id' => $d->id,
            'name' => $d->name,
            'score' => $scores->get($d->id)?->score,
            'tie_order' => $scores->get($d->id)?->tie_order,
            'note' => $scores->get($d->id)?->note,
            'tasks_due' => (int) ($tasks[$d->id]->total ?? 0),
            'tasks_done' => (int) ($tasks[$d->id]->done ?? 0),
            'average_evaluation' => $averages[$d->id] ?? null,
        ])->all();

        usort($rows, fn (array $a, array $b): int => [$b['score'] !== null, (float) $b['score'], $a['tie_order'] ?? PHP_INT_MAX] <=> [$a['score'] !== null, (float) $a['score'], $b['tie_order'] ?? PHP_INT_MAX]);

        $rank = 0;
        $previous = null;

        foreach ($rows as $index => $row) {
            if ($row['score'] === null) {
                $rows[$index] += ['rank' => null, 'tied' => false];

                continue;
            }

            $key = [$row['score'], $row['tie_order']];
            $rank = $key === $previous ? $rank : $index + 1;
            $previous = $key;
            $rows[$index] += ['rank' => $rank, 'tied' => count(array_filter($rows, fn (array $r): bool => $r['score'] === $row['score'] && $r['tie_order'] === $row['tie_order'])) > 1];
        }

        return $rows;
    }

    public function score(int $departmentId, string $period, string $score, ?string $note, Admin $by): void
    {
        $existing = DepartmentScore::query()->firstOrNew(['department_id' => $departmentId, 'period' => $period]);
        // A changed mark makes an earlier tie decision meaningless.
        $changed = $existing->exists && (float) $existing->score !== (float) $score;

        $existing->fill(['score' => $score, 'note' => $note, 'scored_by_name' => $by->name] + ($changed ? ['tie_order' => null] : []))->save();
    }

    public function settleTie(int $departmentId, string $period, int $order, Admin $by): void
    {
        if (! $by->isMotherAdmin() && ! $by->full_access) {
            throw ValidationException::withMessages(['tie' => 'Only a Super Admin can settle a tie.']);
        }

        DepartmentScore::query()->where('department_id', $departmentId)->where('period', $period)->firstOrFail()->update(['tie_order' => $order]);
    }
}
