<?php

use App\Models\Admin;
use App\Models\Evaluation;
use App\Models\EvaluationCriterion;
use App\Models\EvaluationParticipant;
use App\Support\AgencySettings;
use App\Support\Performance\Evaluations;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Mail::fake();
    $this->evals = app(Evaluations::class);
    $this->department = insertRow('departments');
    [$this->leaderAccount, $this->leader] = staffMember(departmentId: $this->department);
    DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->leader->id]);
    [$this->account, $this->employee] = staffMember(departmentId: $this->department);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->quality = EvaluationCriterion::create(['name' => 'Quality', 'weight' => 3, 'is_active' => true, 'department_id' => $this->department]);
    $this->speed = EvaluationCriterion::create(['name' => 'Speed', 'weight' => 1, 'is_active' => true, 'department_id' => null]);
});

afterEach(fn () => Carbon::setTestNow());

function score($test, array $values, bool $submit = true, string $period = '2026-11'): Evaluation
{
    return $test->evals->save($test->employee, $period, $values, 'ok', $submit, $test->leaderAccount);
}

describe('who may score', function () {
    it('is the person\'s Team Leader or a Super Admin, never the person themselves', function () {
        [$other] = staffMember();

        expect($this->evals->mayScore($this->leaderAccount, $this->employee))->toBeTrue()
            ->and($this->evals->mayScore($this->boss, $this->employee))->toBeTrue()
            ->and($this->evals->mayScore($other, $this->employee))->toBeFalse()
            ->and($this->evals->mayScore($this->account, $this->employee))->toBeFalse();
    });

    it('refuses a score from someone else', function () {
        [$other] = staffMember();

        $this->evals->save($this->employee, '2026-11', [], null, true, $other);
    })->throws(ValidationException::class);
});

describe('the score', function () {
    it('is out of ten, each criterion times its weight over the total weight', function () {
        $evaluation = score($this, [$this->quality->id => 8, $this->speed->id => 4]);

        expect($evaluation->total_score)->toBe('7.00')->and($evaluation->status)->toBe('submitted');
    });

    it('uses a criterion for everyone and one for the person\'s department only', function () {
        $other = insertRow('departments');
        EvaluationCriterion::create(['name' => 'Other dept', 'weight' => 5, 'is_active' => true, 'department_id' => $other]);

        expect($this->evals->criteriaFor($this->employee)->pluck('name')->all())->toBe(['Quality', 'Speed']);
    });

    it('ignores a criterion that is switched off', function () {
        $this->speed->update(['is_active' => false]);

        expect(score($this, [$this->quality->id => 6])->total_score)->toBe('6.00');
    });

    it('refuses a score outside zero to ten, a missing one, or a bad month', function () {
        expect(fn () => score($this, [$this->quality->id => 11, $this->speed->id => 5]))->toThrow(ValidationException::class)
            ->and(fn () => score($this, [$this->quality->id => 5]))->toThrow(ValidationException::class)
            ->and(fn () => score($this, [$this->quality->id => 5, $this->speed->id => 5], true, '2026-13'))->toThrow(ValidationException::class);
    });

    it('has to have criteria set up first', function () {
        EvaluationCriterion::query()->delete();

        score($this, []);
    })->throws(ValidationException::class);

    it('keeps a draft as a draft, and saving again replaces the scores', function () {
        score($this, [$this->quality->id => 5, $this->speed->id => 5], false);
        $again = score($this, [$this->quality->id => 9, $this->speed->id => 9], false);

        expect($again->status)->toBe('draft')->and($again->scores()->count())->toBe(2)->and($again->total_score)->toBe('9.00')->and(Evaluation::query()->count())->toBe(1);
    });
});

describe('publishing', function () {
    it('publishes only what was submitted, and locks it against more scoring', function () {
        $draft = score($this, [$this->quality->id => 5, $this->speed->id => 5], false);

        expect(fn () => $this->evals->publish($draft))->toThrow(ValidationException::class);

        $submitted = score($this, [$this->quality->id => 8, $this->speed->id => 4]);
        $this->evals->publish($submitted);

        expect($submitted->refresh()->status)->toBe('published')
            ->and(fn () => score($this, [$this->quality->id => 1, $this->speed->id => 1]))->toThrow(ValidationException::class);
    });
});

describe('other markers', function () {
    beforeEach(function () {
        [, $this->second] = staffMember(departmentId: $this->department);
        $this->evaluation = score($this, [$this->quality->id => 8, $this->speed->id => 8]);
    });

    it('blends their scores by share, the main scorer keeping what is left', function () {
        $this->evals->addMarker($this->employee, '2026-11', $this->second->id, 40, $this->boss);
        $participant = EvaluationParticipant::query()->firstOrFail();
        $this->evals->mark($participant, 5.0, 'fine');
        $this->evals->publish($this->evaluation);

        // 60% of 8 plus 40% of 5
        expect($this->evaluation->refresh()->total_score)->toBe('6.80');
    });

    it('waits for a marker who has not scored yet', function () {
        $this->evals->addMarker($this->employee, '2026-11', $this->second->id, 40, $this->boss);

        $this->evals->publish($this->evaluation);
    })->throws(ValidationException::class);

    it('lets others hold at most ninety percent together, and never the person themselves', function () {
        [, $third] = staffMember(departmentId: $this->department);
        $this->evals->addMarker($this->employee, '2026-11', $this->second->id, 60, $this->boss);

        expect(fn () => $this->evals->addMarker($this->employee, '2026-11', $third->id, 40, $this->boss))->toThrow(ValidationException::class)
            ->and(fn () => $this->evals->addMarker($this->employee, '2026-11', $this->employee->id, 10, $this->boss))->toThrow(ValidationException::class);
    });

    it('can be changed only while the month is not published', function () {
        $this->evals->publish($this->evaluation);

        $this->evals->addMarker($this->employee, '2026-11', $this->second->id, 10, $this->boss);
    })->throws(ValidationException::class);
});

describe('quarter and year figures', function () {
    it('are the plain average of the published months that exist', function () {
        foreach (['2026-01' => 6, '2026-02' => 8, '2026-05' => 10] as $month => $value) {
            $e = score($this, [$this->quality->id => $value, $this->speed->id => $value], true, $month);
            $this->evals->publish($e);
        }
        score($this, [$this->quality->id => 0, $this->speed->id => 0], true, '2026-03'); // submitted, not published

        $roll = $this->evals->rollups($this->employee, 2026);

        expect($roll['quarters'][1])->toBe('7.00')->and($roll['quarters'][2])->toBe('10.00')->and($roll['quarters'][3])->toBeNull()->and($roll['year'])->toBe('8.00');
    });
});

describe('appeals', function () {
    beforeEach(function () {
        Carbon::setTestNow(Carbon::parse('2026-12-14 10:00'));
        AgencySettings::set('performance.appeal_window_days', 7);
        $this->published = $this->evals->publish(score($this, [$this->quality->id => 5, $this->speed->id => 5]));
    });

    it('is allowed once, by the person, on their own published result', function () {
        $appeal = $this->evals->appeal($this->published->refresh(), $this->employee, 'I disagree');

        expect($appeal->status)->toBe('open')
            ->and(fn () => $this->evals->appeal($this->published->refresh(), $this->employee, 'again'))->toThrow(ValidationException::class);
    });

    it('is refused for someone else\'s result, an unpublished one, or after the window', function () {
        [, $other] = staffMember();

        expect(fn () => $this->evals->appeal($this->published->refresh(), $other, 'x'))->toThrow(ValidationException::class);

        Carbon::setTestNow(Carbon::parse('2026-12-30'));

        expect(fn () => $this->evals->appeal($this->published->refresh(), $this->employee, 'x'))->toThrow(ValidationException::class);
    });

    it('is answered once, and reopening sends the month back to the scorer', function () {
        $appeal = $this->evals->appeal($this->published->refresh(), $this->employee, 'unfair');

        $this->evals->resolveAppeal($appeal, 'We will look again', true, $this->boss);

        expect($this->published->refresh()->status)->toBe('draft')
            ->and(fn () => $this->evals->resolveAppeal($appeal->refresh(), 'again', false, $this->boss))->toThrow(ValidationException::class);
    });

    it('leaves the result standing when HR does not reopen', function () {
        $appeal = $this->evals->appeal($this->published->refresh(), $this->employee, 'unfair');

        $this->evals->resolveAppeal($appeal, 'The score stands', false, $this->boss);

        expect($this->published->refresh()->status)->toBe('published');
    });
});
