<?php

use App\Models\Admin;
use App\Models\ProjectTemplate;

beforeEach(function () {
    $this->boss = Admin::factory()->fullAccess()->create();
    $this->department = insertRow('departments');
    $this->template = ProjectTemplate::create(['name' => 'Reel', 'department_id' => $this->department, 'is_active' => true, 'default_budget' => '5000']);
    $this->template->tasks()->create(['position' => 1, 'title' => 'Script', 'estimated_hours' => 2, 'due_offset_days' => 2]);
    $this->template->tasks()->create(['position' => 2, 'title' => 'Edit', 'estimated_hours' => 6, 'due_offset_days' => 6, 'depends_on_position' => 1, 'auto_assign' => true, 'min_level' => 2]);
    $this->template->milestones()->create(['position' => 1, 'name' => 'Rough cut', 'due_offset_days' => 5, 'client_facing' => true]);
});

it('makes a draft copy with the same tasks, order, milestones and budget', function () {
    $this->actingAs($this->boss, 'admin')->post(route('admin.projects.templates.duplicate', $this->template->id))->assertRedirect();

    $copy = ProjectTemplate::query()->where('name', 'Copy of Reel')->firstOrFail();
    $tasks = $copy->tasks()->get();

    expect($copy->is_active)->toBeFalse()
        ->and($copy->service_id)->toBeNull()
        ->and($copy->getAttribute('default_budget'))->toBe($this->template->fresh()->getAttribute('default_budget'))
        ->and($tasks->pluck('title')->all())->toBe(['Script', 'Edit'])
        ->and($tasks[1]->depends_on_position)->toBe(1)
        ->and($tasks[1]->auto_assign)->toBeTrue()
        ->and($tasks[1]->min_level)->toBe(2)
        ->and($copy->milestones()->first()->client_facing)->toBeTrue();
});

it('leaves the original template untouched', function () {
    $this->actingAs($this->boss, 'admin')->post(route('admin.projects.templates.duplicate', $this->template->id));

    expect($this->template->refresh()->is_active)->toBeTrue()
        ->and($this->template->tasks()->count())->toBe(2)
        ->and(ProjectTemplate::query()->count())->toBe(2);
});

it('is refused to staff without the projects permission', function () {
    $without = Admin::factory()->withPermissions(['expenses'])->create();

    $this->actingAs($without, 'admin')->post(route('admin.projects.templates.duplicate', $this->template->id))->assertForbidden();

    expect(ProjectTemplate::query()->count())->toBe(1);
});
