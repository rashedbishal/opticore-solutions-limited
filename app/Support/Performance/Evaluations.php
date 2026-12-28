<?php

namespace App\Support\Performance;

use App\Models\Admin;
use App\Models\Employee;
use App\Models\Evaluation;
use App\Models\EvaluationAppeal;
use App\Models\EvaluationCriterion;
use App\Models\EvaluationParticipant;
use App\Support\AgencySettings;
use App\Support\Orders\OrderNotifications;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Monthly evaluations. The score is out of 10: each criterion's score times its
 * weight, divided by the total weight. Only the person's Team Leader (or a
 * Super Admin) scores; HR publishes; the employee sees only their own result
 * and may appeal once, inside the window.
 */
class Evaluations
{
    /**
     * @return Collection<int, EvaluationCriterion>
     */
    public function criteriaFor(Employee $employee): Collection
    {
        return EvaluationCriterion::query()->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('department_id')->orWhere('department_id', $employee->department_id))
            ->orderBy('id')->get();
    }

    public function mayScore(Admin $admin, Employee $employee): bool
    {
        // Nobody scores themselves, a Super Admin who is also an employee included.
        if ($employee->admin_id === $admin->getKey()) {
            return false;
        }

        if ($admin->is_super_admin || $admin->full_access) {
            return true;
        }

        $selfId = $admin->employee?->id;

        return $selfId !== null && $employee->department?->team_leader_employee_id === $selfId;
    }

    /**
     * @param  array<int, float|int|string>  $scores  criterion id => 0..10
     */
    public function save(Employee $employee, string $period, array $scores, ?string $comment, bool $submit, Admin $by): Evaluation
    {
        if (! $this->mayScore($by, $employee)) {
            throw ValidationException::withMessages(['evaluation' => 'You cannot score this person.']);
        }

        if (preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $period) !== 1) {
            throw ValidationException::withMessages(['period' => 'Use a month like 2026-12.']);
        }

        $criteria = $this->criteriaFor($employee)->keyBy('id');

        if ($criteria->isEmpty()) {
            throw ValidationException::withMessages(['evaluation' => 'HR has not set any criteria for this department yet.']);
        }

        foreach ($criteria as $id => $criterion) {
            $value = $scores[$id] ?? null;

            if (! is_numeric($value) || (float) $value < 0 || (float) $value > 10) {
                throw ValidationException::withMessages(['scores' => "Give \"{$criterion->name}\" a score from 0 to 10."]);
            }
        }

        return DB::connection('admin')->transaction(function () use ($employee, $period, $scores, $comment, $submit, $by, $criteria): Evaluation {
            // Saved twice at once: the second takes the row the first one made, and waits for it.
            $made = Evaluation::query()->createOrFirst(['employee_id' => $employee->id, 'period' => $period]);
            $evaluation = Evaluation::query()->lockForUpdate()->findOrFail($made->id);

            if ($evaluation->status === 'published') {
                throw ValidationException::withMessages(['evaluation' => 'This evaluation is already published. HR can reopen it after an appeal.']);
            }

            $evaluation->scores()->delete();
            $weighted = BigDecimal::zero();
            $weights = 0;

            foreach ($criteria as $id => $criterion) {
                $evaluation->scores()->create(['criterion_id' => $id, 'criterion_name' => $criterion->name, 'weight' => $criterion->weight, 'score' => (string) $scores[$id]]);
                $weighted = $weighted->plus(BigDecimal::of((string) $scores[$id])->multipliedBy($criterion->weight));
                $weights += $criterion->weight;
            }

            $evaluation->update([
                'evaluator_admin_id' => $by->getKey(),
                'evaluator_name' => $by->name,
                'comment' => $comment,
                'total_score' => $weights === 0 ? null : (string) $weighted->dividedBy($weights, 2, RoundingMode::HalfUp),
                'status' => $submit ? 'submitted' : 'draft',
                'submitted_at' => $submit ? now() : null,
            ]);

            return $evaluation;
        });
    }

    /**
     * What the scoring form needs for one person and month.
     *
     * @return array<string, mixed>
     */
    public function form(Employee $employee, string $period): array
    {
        $existing = Evaluation::query()->with('scores')->where('employee_id', $employee->id)->where('period', $period)->first();
        $given = $existing?->scores->keyBy('criterion_id');

        return [
            'employee' => ['id' => $employee->id, 'name' => $employee->full_name],
            'period' => $period,
            'status' => $existing?->status,
            'comment' => $existing?->comment,
            'criteria' => $this->criteriaFor($employee)->map(fn (EvaluationCriterion $c): array => [
                'id' => $c->id,
                'name' => $c->name,
                'weight' => $c->weight,
                // Measured criteria arrive filled in; the scorer may change them.
                'score' => $given?->get($c->id)?->score ?? Measured::score((string) ($c->getAttribute('source') ?? 'manual'), $employee, $period),
            ])->values()->all(),
        ];
    }

    /**
     * Quarterly and yearly figures are worked out from the published monthly
     * results (PERF-09): the plain average of the months that exist.
     *
     * @return array{year: string|null, quarters: array<int, string|null>}
     */
    public function rollups(Employee $employee, int $year): array
    {
        $months = Evaluation::query()->where('employee_id', $employee->id)->where('status', 'published')
            ->where('period', 'like', "{$year}-%")->pluck('total_score', 'period');
        $average = function (array $keys) use ($months): ?string {
            $values = collect($keys)->map(fn (string $k) => $months->get($k))->filter(fn ($v) => $v !== null);

            return $values->isEmpty() ? null : (string) BigDecimal::of((string) $values->sum())->dividedBy($values->count(), 2, RoundingMode::HalfUp);
        };
        $quarters = [];

        foreach ([1, 2, 3, 4] as $q) {
            $quarters[$q] = $average(array_map(fn (int $m): string => sprintf('%d-%02d', $year, $m), range(($q - 1) * 3 + 1, $q * 3)));
        }

        return ['year' => $average($months->keys()->all()), 'quarters' => $quarters];
    }

    public function publish(Evaluation $evaluation): Evaluation
    {
        if ($evaluation->status !== 'submitted') {
            throw ValidationException::withMessages(['evaluation' => 'Only a submitted evaluation can be published.']);
        }

        $evaluation->update(['status' => 'published', 'published_at' => now(), 'total_score' => $this->finalScore($evaluation)]);

        // The employee is told their result is published (and that they may appeal it).
        $account = $evaluation->employee?->account;

        if ($account !== null) {
            rescue(fn () => app(OrderNotifications::class)->toStaff($account, "Your evaluation for {$evaluation->period} is published", 'Your evaluation is ready', ["Your evaluation for {$evaluation->period} is published. You can read it and, if you disagree, appeal it within the appeal window."], 'Open my evaluations', url('/staff/evaluations')));
        }

        return $evaluation;
    }

    /**
     * HR adds someone else to mark this person for the month (PERF-07). The
     * main scorer keeps whatever share is left.
     */
    public function addMarker(Employee $employee, string $period, int $markerId, int $weight, Admin $by): void
    {
        $this->ensureOpen($employee->id, $period);

        $others = (int) EvaluationParticipant::query()->where('employee_id', $employee->id)->where('period', $period)->where('marker_employee_id', '!=', $markerId)->sum('weight');

        if ($markerId === $employee->id) {
            throw ValidationException::withMessages(['marker' => 'People do not mark themselves.']);
        }

        if ($others + $weight > 90) {
            throw ValidationException::withMessages(['marker' => "Other markers can have at most 90% together; {$others}% is already given."]);
        }

        EvaluationParticipant::query()->updateOrCreate(
            ['employee_id' => $employee->id, 'period' => $period, 'marker_employee_id' => $markerId],
            ['weight' => $weight, 'added_by_name' => $by->name],
        );

        $account = Employee::query()->find($markerId)?->account;

        if ($account !== null) {
            app(OrderNotifications::class)->toStaff($account, "Please mark {$employee->full_name} for {$period}", 'A score is wanted from you', ["HR asked you to mark {$employee->full_name} for {$period}."], 'Give your score', route('staff.evaluations'));
        }
    }

    public function removeMarker(EvaluationParticipant $participant): void
    {
        $this->ensureOpen($participant->employee_id, $participant->period);

        $participant->delete();
    }

    public function mark(EvaluationParticipant $participant, float $score, ?string $comment): void
    {
        $this->ensureOpen($participant->employee_id, $participant->period);

        $participant->update(['score' => (string) $score, 'comment' => $comment]);
    }

    private function ensureOpen(int $employeeId, string $period): void
    {
        if (Evaluation::query()->where('employee_id', $employeeId)->where('period', $period)->where('status', 'published')->exists()) {
            throw ValidationException::withMessages(['marker' => 'That month is already published.']);
        }
    }

    /**
     * The criteria average, blended with the other markers by their shares.
     * Worked out from the criteria each time, so publishing twice is safe.
     */
    private function finalScore(Evaluation $evaluation): ?string
    {
        $scores = $evaluation->scores()->get();
        $weights = (int) $scores->sum('weight');

        if ($weights === 0) {
            return $evaluation->total_score;
        }

        $base = $scores->reduce(fn (BigDecimal $sum, $s): BigDecimal => $sum->plus(BigDecimal::of((string) $s->score)->multipliedBy((int) $s->weight)), BigDecimal::zero())
            ->dividedBy($weights, 4, RoundingMode::HalfUp);
        $markers = EvaluationParticipant::query()->where('employee_id', $evaluation->employee_id)->where('period', $evaluation->period)->get();

        if ($markers->contains(fn (EvaluationParticipant $m): bool => $m->score === null)) {
            throw ValidationException::withMessages(['evaluation' => 'Another marker has not given their score yet. Wait for it or remove them.']);
        }

        $share = (int) $markers->sum('weight');
        $total = $markers->reduce(fn (BigDecimal $sum, EvaluationParticipant $m): BigDecimal => $sum->plus(BigDecimal::of((string) $m->score)->multipliedBy($m->weight)), $base->multipliedBy(100 - $share));

        return (string) $total->dividedBy(100, 2, RoundingMode::HalfUp);
    }

    public function appeal(Evaluation $evaluation, Employee $by, string $reason): EvaluationAppeal
    {
        $days = AgencySettings::int('performance.appeal_window_days');

        if ($evaluation->employee_id !== $by->id || $evaluation->status !== 'published') {
            throw ValidationException::withMessages(['appeal' => 'You can only appeal your own published result.']);
        }

        if ($evaluation->published_at === null || $evaluation->published_at->addDays($days)->isPast()) {
            throw ValidationException::withMessages(['appeal' => "The {$days}-day window to appeal has closed."]);
        }

        return DB::connection('admin')->transaction(function () use ($evaluation, $reason): EvaluationAppeal {
            Evaluation::query()->whereKey($evaluation->id)->lockForUpdate()->first();

            if ($evaluation->appeal()->exists()) {
                throw ValidationException::withMessages(['appeal' => 'You have already appealed this month.']);
            }

            return $evaluation->appeal()->create(['reason' => $reason, 'status' => 'open']);
        });
    }

    /**
     * HR answers an appeal. Reopening sends the evaluation back to the scorer
     * as a draft; otherwise the published result stands.
     */
    public function resolveAppeal(EvaluationAppeal $appeal, string $response, bool $reopen, Admin $by): EvaluationAppeal
    {
        if ($appeal->status !== 'open') {
            throw ValidationException::withMessages(['appeal' => 'This appeal is already answered.']);
        }

        DB::connection('admin')->transaction(function () use ($appeal, $response, $reopen, $by): void {
            $appeal->update(['status' => 'resolved', 'response' => $response, 'resolved_by_name' => $by->name, 'resolved_at' => now()]);

            if ($reopen) {
                Evaluation::query()->whereKey($appeal->evaluation_id)->update(['status' => 'draft', 'published_at' => null]);
            }
        });

        // The employee is told how their appeal was answered.
        $account = Evaluation::query()->with('employee.account')->find($appeal->evaluation_id)?->employee?->account;

        if ($account !== null) {
            rescue(fn () => app(OrderNotifications::class)->toStaff($account, 'Your evaluation appeal was answered', 'Your appeal was answered', [$reopen ? 'HR is reviewing your evaluation again.' : 'HR looked at your appeal and the result stands.', "HR's answer: {$response}"], 'Open my evaluations', url('/staff/evaluations')));
        }

        return $appeal;
    }
}
