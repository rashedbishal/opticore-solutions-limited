<?php

namespace App\Support\Projects;

use App\Models\Project;
use App\Models\ProjectTask;
use App\Models\SubProject;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Every move of a project or task due date goes through here. The first date
 * is kept in `original_due_on` and each move is logged with who, why and where
 * it came from (manual, extension request, hold, waiting on the client).
 */
class Deadlines
{
    /**
     * Setting a date for the first time needs no reason and is not a move.
     * Moving or clearing an existing date needs one.
     */
    public function change(Project|ProjectTask $subject, ?string $to, ?string $reason, string $by, string $source = 'manual'): bool
    {
        $from = $subject->due_on?->toDateString();

        if ($from === $to) {
            return false;
        }

        if ($from !== null && ($reason === null || trim($reason) === '')) {
            throw ValidationException::withMessages(['reason' => 'Say why the date is moving.']);
        }

        DB::transaction(function () use ($subject, $from, $to, $reason, $by, $source): void {
            $subject->update(['due_on' => $to]);

            if ($from === null) {
                if ($to !== null && $subject->getAttribute('original_due_on') === null) {
                    $subject->forceFill(['original_due_on' => $to])->saveQuietly();
                }

                return;
            }

            DB::table('deadline_changes')->insert([
                'subject_type' => $subject instanceof Project ? 'project' : 'task',
                'subject_id' => $subject->getKey(),
                'from_due_on' => $from,
                'to_due_on' => $to,
                'reason' => (string) $reason,
                'source' => $source,
                'changed_by_name' => $by,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });

        return true;
    }

    /**
     * Log a whole-project shift by `$days` (a hold or a wait on the client
     * ended). Call it after the project's own date moved and before the tasks'
     * dates are updated, so the tasks still show their old dates.
     */
    public function logShift(Project $project, int $days, string $source, string $reason): void
    {
        if ($days <= 0) {
            return;
        }

        $now = now();

        if ($project->due_on !== null) {
            DB::table('deadline_changes')->insert([
                'subject_type' => 'project', 'subject_id' => $project->id,
                'from_due_on' => $project->due_on->copy()->subDays($days)->toDateString(), 'to_due_on' => $project->due_on->toDateString(),
                'reason' => $reason, 'source' => $source, 'changed_by_name' => 'The system', 'created_at' => $now, 'updated_at' => $now,
            ]);
        }

        DB::table('project_tasks')->whereIn('sub_project_id', SubProject::query()->where('project_id', $project->id)->select('id'))->whereNotNull('due_on')->get(['id', 'due_on'])
            ->chunk(500)->each(fn ($rows) => DB::table('deadline_changes')->insert($rows->map(fn ($t): array => [
                'subject_type' => 'task', 'subject_id' => $t->id,
                'from_due_on' => $t->due_on, 'to_due_on' => Carbon::parse($t->due_on)->addDays($days)->toDateString(),
                'reason' => $reason, 'source' => $source, 'changed_by_name' => 'The system', 'created_at' => $now, 'updated_at' => $now,
            ])->all()));
    }

    /**
     * @return array<string, array<int, string>> subject id => lines, oldest first
     */
    public function history(string $type, Collection|array $ids): array
    {
        return DB::table('deadline_changes')->where('subject_type', $type)->whereIn('subject_id', $ids)->orderBy('id')->get()
            ->groupBy('subject_id')
            ->map(fn ($rows) => $rows->map(fn ($c): string => "{$c->from_due_on} → {$c->to_due_on}: {$c->reason} ({$c->changed_by_name}, ".substr((string) $c->created_at, 0, 10).')')->values()->all())
            ->all();
    }
}
