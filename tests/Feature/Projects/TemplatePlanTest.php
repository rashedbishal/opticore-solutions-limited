<?php

use App\Models\ProjectTemplate;
use App\Models\SubProject;
use App\Support\Projects\Projects;
use App\Support\Projects\TemplatePlan;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    $this->department = insertRow('departments');
    $this->template = ProjectTemplate::create(['name' => 'Reel', 'department_id' => $this->department, 'is_active' => true]);
    $this->plan = app(TemplatePlan::class);
});

function plannedTask(ProjectTemplate $template, array $attrs = []): void
{
    $template->tasks()->create($attrs + ['position' => (int) $template->tasks()->max('position') + 1, 'title' => 'Step', 'estimated_hours' => 2]);
}

it('gives each step a due date counted from today', function () {
    plannedTask($this->template, ['title' => 'Script', 'due_offset_days' => 3]);
    plannedTask($this->template, ['title' => 'Edit', 'due_offset_days' => null]);

    $steps = $this->plan->for($this->template->load('tasks'));

    expect($steps[0]['due_on'])->toBe(now()->addDays(3)->toDateString())->and($steps[1]['due_on'])->toBeNull();
});

it('hands a step to its usual person', function () {
    [, $usual] = staffMember(departmentId: $this->department);
    plannedTask($this->template, ['default_assignee_employee_id' => $usual->id]);

    $step = $this->plan->for($this->template->load('tasks'))[0];

    expect($step['assignee_id'])->toBe($usual->id)->and($step['warnings'])->toBe([]);
});

it('warns when the usual person has left', function () {
    [, $gone] = staffMember(departmentId: $this->department, employee: ['status' => 'former']);
    plannedTask($this->template, ['default_assignee_employee_id' => $gone->id]);

    $step = $this->plan->for($this->template->load('tasks'))[0];

    expect($step['assignee_id'])->toBeNull()->and($step['warnings'][0])->toContain('no longer active');
});

it('warns when the usual person is on leave, but keeps them unless it is automatic', function () {
    [, $away] = staffMember(departmentId: $this->department);
    $type = insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
    insertRow('leave_requests', ['employee_id' => $away->id, 'leave_type_id' => $type, 'from_date' => now()->toDateString(), 'to_date' => now()->addDays(5)->toDateString(), 'days' => 5, 'status' => 'approved']);
    plannedTask($this->template, ['default_assignee_employee_id' => $away->id]);

    $step = $this->plan->for($this->template->load('tasks'))[0];

    expect($step['assignee_id'])->toBe($away->id)->and($step['warnings'][0])->toContain('on leave');
});

it('picks the qualified colleague with the least unfinished work when it is automatic', function () {
    [, $busy] = staffMember(departmentId: $this->department, employee: ['skill_level' => 3]);
    [, $free] = staffMember(departmentId: $this->department, employee: ['skill_level' => 3]);
    $built = projectWithTask($this->department);
    DB::table('project_task_assignees')->insert(['project_task_id' => $built['task'], 'employee_id' => $busy->id, 'created_at' => now(), 'updated_at' => now()]);
    plannedTask($this->template, ['auto_assign' => true]);

    $step = $this->plan->for($this->template->load('tasks'))[0];

    expect($step['assignee_id'])->toBe($free->id);
});

it('leaves out people below the level a step asks for', function () {
    [, $junior] = staffMember(departmentId: $this->department, employee: ['skill_level' => 1]);
    plannedTask($this->template, ['auto_assign' => true, 'min_level' => 3]);

    $step = $this->plan->for($this->template->load('tasks'))[0];

    expect($step['assignee_id'])->toBeNull()->and($step['warnings'][0])->toContain('Team Leader assigns');
});

it('does not give two steps to the same person when another is free', function () {
    [, $a] = staffMember(departmentId: $this->department, employee: ['skill_level' => 3]);
    [, $b] = staffMember(departmentId: $this->department, employee: ['skill_level' => 3]);
    plannedTask($this->template, ['auto_assign' => true]);
    plannedTask($this->template, ['auto_assign' => true]);

    $steps = $this->plan->for($this->template->load('tasks'));

    expect(collect($steps)->pluck('assignee_id')->unique()->count())->toBe(2)->and(collect($steps)->pluck('assignee_id')->all())->toEqualCanonicalizing([$a->id, $b->id]);
});

describe('applying a template to a project', function () {
    beforeEach(function () {
        [, $this->person] = staffMember(departmentId: $this->department);
        $this->template->update(['default_budget' => '9000']);
        plannedTask($this->template, ['title' => 'Script', 'estimated_hours' => 2, 'due_offset_days' => 2, 'default_assignee_employee_id' => $this->person->id]);
        plannedTask($this->template, ['title' => 'Edit', 'estimated_hours' => 6, 'due_offset_days' => 6, 'depends_on_position' => 1]);
        $this->template->milestones()->create(['position' => 1, 'name' => 'Rough cut', 'due_offset_days' => 5, 'client_facing' => true]);
        DB::table('project_template_versions')->insert(['project_template_id' => $this->template->id, 'version' => 3, 'snapshot' => '{}', 'published_by_name' => 'Boss', 'created_at' => now(), 'updated_at' => now()]);
        $this->project = projectWithTask(insertRow('departments'))['project'];
    });

    it('adds a sub-project with its tasks, dates, people and dependencies', function () {
        $sub = app(Projects::class)->applyTemplate($this->project, $this->template->refresh());

        $tasks = $sub->tasks()->get();

        expect($sub->name)->toBe('Reel')
            ->and($sub->approval)->toBe('pending')
            ->and($sub->getAttribute('template_version'))->toBe(3)
            ->and($tasks->pluck('title')->all())->toBe(['Script', 'Edit'])
            ->and($tasks[0]->due_on->toDateString())->toBe(now()->addDays(2)->toDateString())
            ->and($tasks[0]->assigneeIds())->toBe([$this->person->id])
            ->and(DB::table('project_task_dependencies')->where('project_task_id', $tasks[1]->id)->value('depends_on_task_id'))->toBe($tasks[0]->id)
            ->and($sub->milestones()->count())->toBe(1);
    });

    it('sets the project budget from the template when it has none, and leaves a set one', function () {
        app(Projects::class)->applyTemplate($this->project, $this->template->refresh());

        expect((float) $this->project->refresh()->budget)->toBe(9000.0);

        $this->project->update(['budget' => '100']);
        app(Projects::class)->applyTemplate($this->project, $this->template->refresh());

        expect((float) $this->project->refresh()->budget)->toBe(100.0);
    });

    it('keeps the version the sub-project was made from when the template changes later', function () {
        $sub = app(Projects::class)->applyTemplate($this->project, $this->template->refresh());
        DB::table('project_template_versions')->insert(['project_template_id' => $this->template->id, 'version' => 4, 'snapshot' => '{}', 'published_by_name' => 'Boss', 'created_at' => now(), 'updated_at' => now()]);

        expect(SubProject::query()->findOrFail($sub->id)->getAttribute('template_version'))->toBe(3);
    });
});
