<?php

use App\Models\Admin;
use App\Models\ProjectMilestone;
use App\Models\ProjectTemplate;
use App\Models\SubProject;
use App\Support\Projects\Milestones;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->milestones = app(Milestones::class);
    $this->boss = Admin::factory()->create(['is_super_admin' => true]);
});

it('keeps the first date when a milestone is added with one', function () {
    $built = projectWithTask();
    $m = $this->milestones->add($built['project'], null, 'Kickoff', '2026-12-20', null, true);

    expect($m->due_on->toDateString())->toBe('2026-12-20')
        ->and($m->original_due_on->toDateString())->toBe('2026-12-20')
        ->and($m->client_facing)->toBeTrue()
        ->and($m->status)->toBe('open');
});

it('refuses a sub-project that belongs to another project', function () {
    $one = projectWithTask();
    $two = projectWithTask();

    $this->milestones->add($one['project'], SubProject::query()->findOrFail($two['sub']), 'Draft', null, null, false);
})->throws(ValidationException::class);

it('needs a reason to move a date, logs the move and keeps the first date', function () {
    $built = projectWithTask();
    $m = $this->milestones->add($built['project'], null, 'Review', '2026-12-20', null, false);

    expect(fn () => $this->milestones->update($m, ['due_on' => '2026-12-27'], '  ', $this->boss))->toThrow(ValidationException::class);

    $this->milestones->update($m, ['due_on' => '2026-12-27'], 'client is away', $this->boss);
    $m->refresh();

    expect($m->due_on->toDateString())->toBe('2026-12-27')
        ->and($m->original_due_on->toDateString())->toBe('2026-12-20')
        ->and(DB::table('project_milestone_changes')->where('project_milestone_id', $m->id)->value('reason'))->toBe('client is away');
});

it('lets a date be set for the first time without a reason', function () {
    $built = projectWithTask();
    $m = $this->milestones->add($built['project'], null, 'Delivery', null, null, false);

    $this->milestones->update($m, ['due_on' => '2026-12-30'], null, $this->boss);

    expect($m->refresh()->original_due_on->toDateString())->toBe('2026-12-30')
        ->and(DB::table('project_milestone_changes')->count())->toBe(0);
});

it('lets only the department Team Leader or a Super Admin finish a sub-project milestone', function () {
    $department = insertRow('departments');
    [$leaderAccount, $leader] = staffMember(departmentId: $department);
    DB::connection('admin')->table('departments')->where('id', $department)->update(['team_leader_employee_id' => $leader->id]);
    [$otherAccount] = staffMember();
    $built = projectWithTask($department);
    $m = $this->milestones->add($built['project'], SubProject::query()->findOrFail($built['sub']), 'First cut', null, null, false);

    expect(fn () => $this->milestones->complete($m, true, $otherAccount))->toThrow(ValidationException::class);

    $this->milestones->complete($m, true, $leaderAccount);
    expect($m->refresh()->status)->toBe('done')->and($m->completed_at)->not->toBeNull();

    $this->milestones->complete($m, false, $this->boss);
    expect($m->refresh()->status)->toBe('open')->and($m->completed_at)->toBeNull();
});

it('lets only the Project Manager or a Super Admin finish a whole-project milestone', function () {
    [$pmAccount, $pm] = staffMember();
    [$otherAccount] = staffMember();
    $built = projectWithTask(project: ['pm_employee_id' => $pm->id]);
    $m = $this->milestones->add($built['project'], null, 'Sign-off', null, null, true);

    expect(fn () => $this->milestones->complete($m, true, $otherAccount))->toThrow(ValidationException::class);

    $this->milestones->complete($m, true, $pmAccount);

    expect($m->refresh()->status)->toBe('done');
});

it('moves unfinished milestones by the days a hold lasted and leaves finished ones', function () {
    $built = projectWithTask();
    $open = $this->milestones->add($built['project'], null, 'Open one', '2026-12-10', null, false);
    $done = $this->milestones->add($built['project'], null, 'Done one', '2026-12-10', null, false);
    $done->update(['status' => 'done']);

    $this->milestones->shiftAll($built['project']->id, 4);

    expect($open->refresh()->due_on->toDateString())->toBe('2026-12-14')
        ->and($done->refresh()->due_on->toDateString())->toBe('2026-12-10');
});

it('copies a template\'s milestones onto a sub-project with their offsets and client flag', function () {
    $department = insertRow('departments');
    $template = ProjectTemplate::create(['name' => 'Reel', 'department_id' => $department, 'is_active' => true]);
    $template->milestones()->create(['position' => 1, 'name' => 'Storyboard', 'due_offset_days' => 5, 'client_facing' => true]);
    $template->milestones()->create(['position' => 2, 'name' => 'Final cut', 'due_offset_days' => null, 'client_facing' => false]);
    $built = projectWithTask($department);

    $this->milestones->fromTemplate($built['project'], SubProject::query()->findOrFail($built['sub']), $template->load('milestones'));

    $rows = ProjectMilestone::query()->where('sub_project_id', $built['sub'])->orderBy('sort_order')->get();

    expect($rows->pluck('name')->all())->toBe(['Storyboard', 'Final cut'])
        ->and($rows[0]->due_on->toDateString())->toBe(now()->addDays(5)->toDateString())
        ->and($rows[0]->client_facing)->toBeTrue()
        ->and($rows[1]->due_on)->toBeNull();
});

it('swaps places with the neighbour when moved up or down', function () {
    $built = projectWithTask();
    $a = $this->milestones->add($built['project'], null, 'A', null, null, false);
    $b = $this->milestones->add($built['project'], null, 'B', null, null, false);

    $this->milestones->move($b, true);

    expect(ProjectMilestone::query()->where('project_id', $built['project']->id)->orderBy('sort_order')->pluck('name')->all())->toBe(['B', 'A']);

    $this->milestones->move($b->refresh(), true); // already first: nothing changes
    expect($a->refresh()->sort_order)->toBeGreaterThan($b->refresh()->sort_order);
});

it('refuses the milestone screens to staff without the projects permission', function () {
    $built = projectWithTask();
    $without = Admin::factory()->withPermissions(['expenses'])->create();

    $this->actingAs($without, 'admin')
        ->post(route('admin.projects.milestones.store', $built['project']->id), ['name' => 'Nope'])
        ->assertForbidden();

    expect(ProjectMilestone::query()->where('name', 'Nope')->exists())->toBeFalse();
});

it('lets staff with the projects permission add a milestone', function () {
    $built = projectWithTask();
    $with = Admin::factory()->withPermissions(['projects'])->create();

    $this->actingAs($with, 'admin')
        ->post(route('admin.projects.milestones.store', $built['project']->id), ['name' => 'Yes', 'client_facing' => true])
        ->assertRedirect();

    expect(ProjectMilestone::query()->where('name', 'Yes')->value('client_facing'))->toBeTrue();
});
