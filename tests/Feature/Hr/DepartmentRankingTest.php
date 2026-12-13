<?php

use App\Models\Admin;
use App\Models\DepartmentScore;
use App\Models\Evaluation;
use App\Support\Performance\DepartmentRanking;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->ranking = app(DepartmentRanking::class);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    DB::connection('admin')->table('departments')->delete();
    $this->a = insertRow('departments', ['name' => 'Alpha', 'is_active' => true]);
    $this->b = insertRow('departments', ['name' => 'Beta', 'is_active' => true]);
    $this->c = insertRow('departments', ['name' => 'Gamma', 'is_active' => true]);
});

function rankOf($test, string $period = '2026-11'): array
{
    return collect($test->ranking->for($period))->keyBy('name')->all();
}

it('puts the best mark first and unmarked departments last without a rank', function () {
    $this->ranking->score($this->a, '2026-11', '7.5', null, $this->boss);
    $this->ranking->score($this->b, '2026-11', '9.0', 'great month', $this->boss);

    $rows = $this->ranking->for('2026-11');

    expect(collect($rows)->pluck('name')->all())->toBe(['Beta', 'Alpha', 'Gamma'])
        ->and(collect($rows)->pluck('rank')->all())->toBe([1, 2, null])
        ->and($rows[0]['note'])->toBe('great month');
});

it('gives equal marks the same rank and flags them as tied', function () {
    $this->ranking->score($this->a, '2026-11', '8', null, $this->boss);
    $this->ranking->score($this->b, '2026-11', '8', null, $this->boss);

    $rows = rankOf($this);

    expect($rows['Alpha']['rank'])->toBe(1)->and($rows['Beta']['rank'])->toBe(1)->and($rows['Alpha']['tied'])->toBeTrue();
});

it('lets a Super Admin settle a tie, and nobody else', function () {
    $this->ranking->score($this->a, '2026-11', '8', null, $this->boss);
    $this->ranking->score($this->b, '2026-11', '8', null, $this->boss);
    $hr = Admin::factory()->withPermissions(['evaluations'])->create();

    expect(fn () => $this->ranking->settleTie($this->b, '2026-11', 1, $hr))->toThrow(ValidationException::class);

    $this->ranking->settleTie($this->b, '2026-11', 1, $this->boss);
    $this->ranking->settleTie($this->a, '2026-11', 2, $this->boss);
    $rows = rankOf($this);

    expect($rows['Beta']['rank'])->toBe(1)->and($rows['Alpha']['rank'])->toBe(2)->and($rows['Beta']['tied'])->toBeFalse();
});

it('forgets a tie decision when the mark changes', function () {
    $this->ranking->score($this->a, '2026-11', '8', null, $this->boss);
    $this->ranking->settleTie($this->a, '2026-11', 1, $this->boss);

    $this->ranking->score($this->a, '2026-11', '8', 'same', $this->boss);
    expect(rankOf($this)['Alpha']['tie_order'])->toBe(1);

    $this->ranking->score($this->a, '2026-11', '9', null, $this->boss);
    expect(rankOf($this)['Alpha']['tie_order'])->toBeNull();
});

it('settles nothing for a department with no mark', function () {
    $this->ranking->settleTie($this->a, '2026-11', 1, $this->boss);
})->throws(ModelNotFoundException::class);

it('keeps each month apart', function () {
    $this->ranking->score($this->a, '2026-10', '9', null, $this->boss);

    expect(rankOf($this, '2026-11')['Alpha']['score'])->toBeNull();
});

it('counts tasks due in the month and how many are done, per department', function () {
    $built = projectWithTask($this->a);
    $done = DB::table('project_statuses')->insertGetId(['name' => 'Done', 'sort_order' => 9, 'is_finished' => true, 'created_at' => now(), 'updated_at' => now()]);
    DB::table('project_tasks')->where('id', $built['task'])->update(['due_on' => '2026-11-10', 'status_id' => $done]);
    DB::table('project_tasks')->insert(['id' => (string) Str::ulid(), 'sub_project_id' => $built['sub'], 'title' => 'Open', 'status_id' => $built['status'], 'estimated_hours' => 1, 'due_on' => '2026-11-20', 'created_at' => now(), 'updated_at' => now()]);
    DB::table('project_tasks')->insert(['id' => (string) Str::ulid(), 'sub_project_id' => $built['sub'], 'title' => 'Other month', 'status_id' => $built['status'], 'estimated_hours' => 1, 'due_on' => '2026-10-20', 'created_at' => now(), 'updated_at' => now()]);

    $row = rankOf($this)['Alpha'];

    expect($row['tasks_due'])->toBe(2)->and($row['tasks_done'])->toBe(1);
});

it('shows the average evaluation of the department, for HR to judge by', function () {
    [, $one] = staffMember(departmentId: $this->a);
    [, $two] = staffMember(departmentId: $this->a);
    foreach ([[$one, '6.00'], [$two, '8.00']] as [$employee, $total]) {
        Evaluation::create(['employee_id' => $employee->id, 'period' => '2026-11', 'status' => 'published', 'total_score' => $total]);
    }
    Evaluation::create(['employee_id' => $one->id, 'period' => '2026-10', 'status' => 'published', 'total_score' => '1.00']);

    expect(rankOf($this)['Alpha']['average_evaluation'])->toBe(7.0)->and(rankOf($this)['Beta']['average_evaluation'])->toBeNull();
});

it('is scored through the screen only by staff with the evaluations permission', function () {
    $hr = Admin::factory()->withPermissions(['evaluations'])->create();
    $other = Admin::factory()->withPermissions(['blogs'])->create();
    $payload = ['department_id' => $this->a, 'period' => '2026-11', 'score' => 8];

    $this->actingAs($other, 'admin')->post(route('admin.evaluations.ranking.score'), $payload)->assertForbidden();
    expect(DepartmentScore::query()->count())->toBe(0);
});
