<?php

use App\Models\Admin;
use App\Models\DepartmentYearWinner;

beforeEach(function () {
    $this->department = insertRow('departments');
    [, $this->member] = staffMember(departmentId: $this->department);
    [, $this->outsider] = staffMember();
    $this->hr = Admin::factory()->withPermissions(['evaluations'])->create();
});

it('lets HR pick one person of a department as the year\'s winner, with a note', function () {
    $this->actingAs($this->hr, 'admin')->post(route('admin.evaluations.winners.pick'), [
        'year' => 2026, 'department_id' => $this->department, 'employee_id' => $this->member->id, 'note' => 'Most improved',
    ])->assertRedirect();

    $winner = DepartmentYearWinner::query()->firstOrFail();

    expect($winner->employee_id)->toBe($this->member->id)
        ->and($winner->year)->toBe(2026)
        ->and($winner->note)->toBe('Most improved')
        ->and($winner->chosen_by_name)->toBe($this->hr->name);
});

it('replaces the winner when HR changes their mind, keeping one per department and year', function () {
    [, $second] = staffMember(departmentId: $this->department);
    $pick = fn ($employee) => $this->actingAs($this->hr, 'admin')->post(route('admin.evaluations.winners.pick'), [
        'year' => 2026, 'department_id' => $this->department, 'employee_id' => $employee->id,
    ]);

    $pick($this->member);
    $pick($second);

    expect(DepartmentYearWinner::query()->count())->toBe(1)
        ->and(DepartmentYearWinner::query()->value('employee_id'))->toBe($second->id);
});

it('keeps each year\'s winner on record', function () {
    $pick = fn (int $year) => $this->actingAs($this->hr, 'admin')->post(route('admin.evaluations.winners.pick'), [
        'year' => $year, 'department_id' => $this->department, 'employee_id' => $this->member->id,
    ]);

    $pick(2025);
    $pick(2026);

    expect(DepartmentYearWinner::query()->orderBy('year')->pluck('year')->all())->toBe([2025, 2026]);
});

it('refuses someone who is not in that department', function () {
    $this->actingAs($this->hr, 'admin')->post(route('admin.evaluations.winners.pick'), [
        'year' => 2026, 'department_id' => $this->department, 'employee_id' => $this->outsider->id,
    ])->assertNotFound();

    expect(DepartmentYearWinner::query()->count())->toBe(0);
});

it('is closed to staff without the evaluations permission', function () {
    $other = Admin::factory()->withPermissions(['expenses'])->create();

    $this->actingAs($other, 'admin')->post(route('admin.evaluations.winners.pick'), [
        'year' => 2026, 'department_id' => $this->department, 'employee_id' => $this->member->id,
    ])->assertForbidden();

    expect(DepartmentYearWinner::query()->count())->toBe(0);
});

it('shows the year\'s winners and earlier years on the evaluations page', function () {
    DepartmentYearWinner::create(['year' => 2025, 'department_id' => $this->department, 'employee_id' => $this->member->id, 'chosen_by_name' => 'HR']);
    DepartmentYearWinner::create(['year' => 2026, 'department_id' => $this->department, 'employee_id' => $this->member->id, 'chosen_by_name' => 'HR']);

    $this->actingAs($this->hr, 'admin')->get(route('admin.evaluations.index', ['period' => '2026-03']))
        ->assertInertia(fn ($page) => $page->where('winners.year', 2026)->has('winners.rows', 1)->has('winners.past', 1));
});
