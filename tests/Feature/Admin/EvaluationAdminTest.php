<?php

use App\Models\Admin;
use App\Models\DepartmentScore;
use App\Models\DepartmentYearWinner;
use App\Models\Evaluation;
use App\Models\EvaluationAppeal;
use App\Models\EvaluationCriterion;
use App\Models\EvaluationParticipant;
use App\Support\Performance\Evaluations;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->hr = Admin::factory()->withPermissions(['evaluations'])->create();
    [$this->account, $this->employee] = staffMember(employee: ['full_name' => 'Rina Akter', 'joined_on' => '2025-01-01']);
    $this->criterion = EvaluationCriterion::create(['name' => 'Quality', 'weight' => 60, 'is_active' => true]);
    EvaluationCriterion::create(['name' => 'Speed', 'weight' => 40, 'is_active' => true]);
});

/** Scores through the service (the HTTP call is tested once, below), so a test keeps one signed-in person. */
function scoreFor($test, array $values = [8, 6], bool $submit = true, bool $overHttp = false)
{
    $ids = EvaluationCriterion::query()->orderBy('id')->pluck('id');
    $scores = [$ids[0] => $values[0], $ids[1] => $values[1]];

    if ($overHttp) {
        return $test->actingAs($test->boss, 'admin')->post("/admin/evaluations/employees/{$test->employee->id}", ['period' => '2026-11', 'scores' => $scores, 'comment' => 'Good', 'submit' => $submit]);
    }

    return app(Evaluations::class)->save($test->employee, '2026-11', $scores, 'Good', $submit, $test->boss);
}

beforeEach(function () {
    $this->boss = Admin::factory()->create(['full_access' => true, 'is_super_admin' => false]);
});

it('shows the month with everyone\'s status and refuses a bad month', function () {
    $this->actingAs($this->hr, 'admin')->get('/admin/evaluations?period=2026-11')->assertOk()->assertInertia(fn ($page) => $page->component('Admin/Evaluations/Index')->where('period', '2026-11')->has('rows', 1)->has('criteria', 2));
    $this->actingAs($this->hr, 'admin')->get('/admin/evaluations?period=2026-13')->assertSessionHasErrors('period');
});

it('keeps people without the evaluations permission out', function () {
    $other = Admin::factory()->withPermissions(['payroll'])->create();

    $this->actingAs($other, 'admin')->get('/admin/evaluations')->assertForbidden();
});

it('adds a criterion, changes its weight, and switches it off', function () {
    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/criteria', ['name' => 'Teamwork', 'weight' => 20])->assertRedirect();
    $criterion = EvaluationCriterion::where('name', 'Teamwork')->firstOrFail();

    $this->actingAs($this->hr, 'admin')->put("/admin/evaluations/criteria/{$criterion->id}", ['weight' => 25, 'is_active' => false])->assertRedirect();

    expect($criterion->fresh()->weight)->toBe(25)->and($criterion->fresh()->is_active)->toBeFalse();
    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/criteria', ['name' => 'Heavy', 'weight' => 500])->assertSessionHasErrors('weight');
});

it('shows the scoring form to a Super Admin and fills in the score', function () {
    $this->actingAs($this->boss, 'admin')->get("/admin/evaluations/employees/{$this->employee->id}?period=2026-11")->assertOk()->assertInertia(fn ($page) => $page->has('form.criteria', 2));

    scoreFor($this, [8, 6], true, true)->assertRedirect();
    expect(Evaluation::firstOrFail()->total_score)->toBe('7.20')->and(Evaluation::firstOrFail()->status)->toBe('submitted');
});

it('refuses a score outside 0 to 10', function () {
    scoreFor($this, [11, 5], true, true)->assertSessionHasErrors('scores');
});

it('refuses a person who may not score', function () {
    $this->actingAs($this->hr, 'admin')->get("/admin/evaluations/employees/{$this->employee->id}?period=2026-11")->assertForbidden();
});

it('does not let the Team Leader of another department score', function () {
    [$otherAccount] = staffMember();

    $this->actingAs($otherAccount, 'admin')->get("/admin/evaluations/employees/{$this->employee->id}?period=2026-11")->assertForbidden();
});

it('publishes a submitted evaluation and then refuses a change', function () {
    scoreFor($this, [8, 6]);
    $evaluation = Evaluation::firstOrFail();

    $this->actingAs($this->hr, 'admin')->post("/admin/evaluations/{$evaluation->id}/publish")->assertRedirect();
    expect($evaluation->fresh()->status)->toBe('published');

    expect(fn () => scoreFor($this, [1, 1]))->toThrow(ValidationException::class);
});

it('will not publish a draft', function () {
    scoreFor($this, [8, 6], false);

    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/'.Evaluation::firstOrFail()->id.'/publish')->assertSessionHasErrors('evaluation');
});

it('adds a second marker, waits for their score, and refuses more than 90 percent', function () {
    [, $marker] = staffMember();
    $month = '2026-11';

    $this->actingAs($this->hr, 'admin')->post("/admin/evaluations/employees/{$this->employee->id}/markers", ['period' => $month, 'marker_employee_id' => $marker->id, 'weight' => 30])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post("/admin/evaluations/employees/{$this->employee->id}/markers", ['period' => $month, 'marker_employee_id' => $this->employee->id, 'weight' => 10])->assertSessionHasErrors('marker');

    [, $second] = staffMember();
    $this->actingAs($this->hr, 'admin')->post("/admin/evaluations/employees/{$this->employee->id}/markers", ['period' => $month, 'marker_employee_id' => $second->id, 'weight' => 70])->assertSessionHasErrors('marker');

    $participant = EvaluationParticipant::firstOrFail();
    $this->actingAs($this->hr, 'admin')->delete("/admin/evaluations/markers/{$participant->id}")->assertRedirect();
    expect(EvaluationParticipant::count())->toBe(0);
});

it('blends a marker\'s score into the published result', function () {
    [$markerAccount, $marker] = staffMember();
    scoreFor($this, [8, 6]);
    $participant = EvaluationParticipant::create(['employee_id' => $this->employee->id, 'period' => '2026-11', 'marker_employee_id' => $marker->id, 'weight' => 50]);
    $evaluation = Evaluation::firstOrFail();

    $this->actingAs($this->hr, 'admin')->post("/admin/evaluations/{$evaluation->id}/publish")->assertSessionHasErrors('evaluation');

    $participant->update(['score' => '9']);
    $this->actingAs($this->hr, 'admin')->post("/admin/evaluations/{$evaluation->id}/publish")->assertRedirect();

    expect($evaluation->fresh()->total_score)->toBe('8.10');
});

it('answers an appeal and can send the evaluation back as a draft', function () {
    scoreFor($this, [8, 6]);
    $evaluation = Evaluation::firstOrFail();
    $evaluation->update(['status' => 'published', 'published_at' => now()]);
    $appeal = EvaluationAppeal::create(['evaluation_id' => $evaluation->id, 'reason' => 'Unfair', 'status' => 'open']);

    $this->actingAs($this->hr, 'admin')->post("/admin/evaluations/appeals/{$appeal->id}", ['response' => 'We will look again', 'reopen' => true])->assertRedirect();

    expect($appeal->fresh()->status)->toBe('resolved')->and($evaluation->fresh()->status)->toBe('draft');
    $this->actingAs($this->hr, 'admin')->post("/admin/evaluations/appeals/{$appeal->id}", ['response' => 'Again'])->assertSessionHasErrors('appeal');
});

it('ranks departments by HR\'s mark and keeps the order of a tie for a Super Admin', function () {
    $other = insertRow('departments', ['name' => 'Other dept']);
    $mine = $this->employee->department_id;

    $this->actingAs($this->hr, 'admin')->get('/admin/evaluations/ranking?period=2026-11')->assertOk();
    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/ranking', ['department_id' => $mine, 'period' => '2026-11', 'score' => 8.5])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/ranking', ['department_id' => $other, 'period' => '2026-11', 'score' => 8.5])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/ranking', ['department_id' => $other, 'period' => '2026-11', 'score' => 11])->assertSessionHasErrors('score');

    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/ranking/tie', ['department_id' => $mine, 'period' => '2026-11', 'order' => 1])->assertSessionHasErrors('tie');
    expect(DepartmentScore::whereNotNull('tie_order')->count())->toBe(0);
});

it('lets a Super Admin settle a tie', function () {
    DepartmentScore::create(['department_id' => $this->employee->department_id, 'period' => '2026-11', 'score' => '8.5', 'scored_by_name' => 'HR']);

    $this->actingAs($this->boss, 'admin')->post('/admin/evaluations/ranking/tie', ['department_id' => $this->employee->department_id, 'period' => '2026-11', 'order' => 1])->assertRedirect();

    expect(DepartmentScore::firstOrFail()->tie_order)->toBe(1);
});

it('picks one winner per department and year, from that department only', function () {
    [, $outsider] = staffMember();

    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/winners', ['year' => 2026, 'department_id' => $this->employee->department_id, 'employee_id' => $this->employee->id, 'note' => 'Best year'])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/winners', ['year' => 2026, 'department_id' => $this->employee->department_id, 'employee_id' => $this->employee->id, 'note' => 'Changed my mind'])->assertRedirect();
    expect(DepartmentYearWinner::count())->toBe(1)->and(DepartmentYearWinner::firstOrFail()->note)->toBe('Changed my mind');

    $this->actingAs($this->hr, 'admin')->post('/admin/evaluations/winners', ['year' => 2026, 'department_id' => $this->employee->department_id, 'employee_id' => $outsider->id])->assertNotFound();
});

it('shows an employee only their own published results', function () {
    scoreFor($this, [8, 6]);
    Evaluation::firstOrFail()->update(['status' => 'published', 'published_at' => now()]);
    [$strangerAccount] = staffMember();

    $this->actingAs($this->account, 'admin')->get('/staff/evaluations')->assertOk()->assertInertia(fn ($page) => $page->has('results', 1));
    $this->actingAs($strangerAccount, 'admin')->get('/staff/evaluations')->assertInertia(fn ($page) => $page->has('results', 0));
});

it('lets an employee appeal once and only inside the window', function () {
    scoreFor($this, [8, 6]);
    $evaluation = Evaluation::firstOrFail();
    $evaluation->update(['status' => 'published', 'published_at' => now()]);

    $this->actingAs($this->account, 'admin')->post("/staff/evaluations/{$evaluation->id}/appeal", ['reason' => 'Please check'])->assertRedirect();
    $this->actingAs($this->account, 'admin')->post("/staff/evaluations/{$evaluation->id}/appeal", ['reason' => 'Again'])->assertSessionHasErrors('appeal');
});
