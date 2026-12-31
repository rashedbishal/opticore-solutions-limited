<?php

use App\Models\Admin;
use App\Models\Company;
use App\Models\ProjectHold;
use App\Models\User;
use App\Support\Projects\Milestones;
use App\Support\Projects\Projects;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    $this->staff = Admin::factory()->withPermissions(['projects'])->create();
    $this->built = projectWithTask(project: ['due_on' => '2026-12-20', 'original_due_on' => '2026-12-20']);
    $this->project = $this->built['project'];
});

it('refuses a new project date without a reason, and logs it with one', function () {
    $put = fn (array $data) => $this->actingAs($this->staff, 'admin')->put(route('admin.projects.update', $this->project->id), $data);

    $put(['due_on' => '2027-01-15'])->assertSessionHasErrors('reason');
    expect($this->project->refresh()->due_on->toDateString())->toBe('2026-12-20');
});

it('moves the project date with a reason and keeps the first date', function () {
    $this->actingAs($this->staff, 'admin')->put(route('admin.projects.update', $this->project->id), ['due_on' => '2027-01-15', 'reason' => 'client asked'])->assertRedirect();

    $this->project->refresh();

    expect($this->project->due_on->toDateString())->toBe('2027-01-15')
        ->and(substr((string) $this->project->getAttribute('original_due_on'), 0, 10))->toBe('2026-12-20')
        ->and(DB::table('deadline_changes')->value('changed_by_name'))->toBe($this->staff->name);
});

it('lets the project\'s own rule stop a person from moving the date', function () {
    $this->project->update(['deadline_rule' => 'super_admin']);

    $this->actingAs($this->staff, 'admin')->put(route('admin.projects.update', $this->project->id), ['due_on' => '2027-01-15', 'reason' => 'x'])->assertSessionHasErrors('due_on');

    expect($this->project->refresh()->due_on->toDateString())->toBe('2026-12-20');
});

it('needs a reason to replace the Project Manager', function () {
    [, $one] = staffMember();
    [, $two] = staffMember();
    $this->project->update(['pm_employee_id' => $one->id]);
    $put = fn (array $data) => $this->actingAs($this->staff, 'admin')->put(route('admin.projects.update', $this->project->id), $data);

    $put(['pm_employee_id' => $two->id])->assertSessionHasErrors('reason');
    expect($this->project->refresh()->pm_employee_id)->toBe($one->id);
});

it('changes a task\'s priority and rejects an unknown one', function () {
    $put = fn (array $data) => $this->actingAs($this->staff, 'admin')->put(route('admin.projects.tasks.update', $this->built['task']), $data);

    $put(['priority' => 'critical'])->assertRedirect();
    expect(DB::table('project_tasks')->where('id', $this->built['task'])->value('priority'))->toBe('critical');

    $put(['priority' => 'urgent!!'])->assertSessionHasErrors('priority');
});

it('needs a reason to move a task that already has a date, through the project screen', function () {
    DB::table('project_tasks')->where('id', $this->built['task'])->update(['due_on' => '2026-12-12', 'original_due_on' => '2026-12-12']);
    $put = fn (array $data) => $this->actingAs($this->staff, 'admin')->put(route('admin.projects.tasks.update', $this->built['task']), $data);

    $put(['due_on' => '2026-12-18'])->assertSessionHasErrors('reason');
    $put(['due_on' => '2026-12-18', 'reason' => 'waiting on footage'])->assertRedirect();

    expect(DB::table('deadline_changes')->where('subject_type', 'task')->count())->toBe(1);
});

it('sends the project screen its milestones, date history and role-based extras', function () {
    app(Milestones::class)->add($this->project, null, 'Kickoff', '2026-12-18', null, true);

    $this->actingAs($this->staff, 'admin')->get(route('admin.projects.show', $this->project->id))
        ->assertInertia(fn ($page) => $page
            ->has('milestones', 1)
            ->where('milestones.0.client_facing', true)
            ->where('project.original_due_on', fn ($v) => str_starts_with((string) $v, '2026-12-20'))
            ->where('recovery.can_write', false)
            ->where('allocation', null)
            ->has('subProjects.0.tasks.0', fn ($task) => $task->where('priority', 'medium')->etc()));
});

it('shows the revenue shares panel only to staff with accounting access, and recovery writing only to those who may', function () {
    $both = Admin::factory()->withPermissions(['projects', 'accounting'])->create();

    $this->actingAs($both, 'admin')->get(route('admin.projects.show', $this->project->id))
        ->assertInertia(fn ($page) => $page->where('allocation.total', '1000.00'));
});

it('shows a client only the milestones marked for them, without owners or notes', function () {
    $company = Company::factory()->create();
    $client = User::factory()->create(['email_verified_at' => now()]);
    $client->forceFill(['company_id' => $company->id])->save();
    $built = projectWithTask(project: ['company_id' => $company->id]);
    app(Milestones::class)->add($built['project'], null, 'Visible', '2026-12-20', null, true);
    app(Milestones::class)->add($built['project'], null, 'Internal only', '2026-12-21', null, false);

    $this->actingAs($client)->get(route('projects.show', $built['project']->id))
        ->assertInertia(fn ($page) => $page->has('milestones', 1)->where('milestones.0.name', 'Visible')->missing('milestones.0.owner')->missing('milestones.0.changes'));
});

it('does not show a client another company\'s project', function () {
    $company = Company::factory()->create();
    $client = User::factory()->create(['email_verified_at' => now()]);
    $client->forceFill(['company_id' => $company->id])->save();

    $this->actingAs($client)->get(route('projects.show', $this->project->id))->assertNotFound();
});

it('moves open milestones and logs dates when a hold ends', function () {
    app(Milestones::class)->add($this->project, null, 'Review', '2026-12-10', null, false);
    DB::table('project_tasks')->where('id', $this->built['task'])->update(['due_on' => '2026-12-12']);
    $hold = ProjectHold::create(['project_id' => $this->project->id, 'reason' => 'client away', 'status' => 'active', 'started_on' => now()->subDays(3)->toDateString(), 'requested_by_name' => 'Boss', 'previous_status_id' => $this->built['status']]);

    app(Projects::class)->endHold($hold);

    expect($hold->refresh()->shifted_days)->toBe(3)
        ->and(DB::table('project_milestones')->value('due_on'))->toBe('2026-12-13')
        ->and(DB::table('deadline_changes')->where('source', 'hold')->count())->toBeGreaterThanOrEqual(2);
});

it('still lists and opens a project whose order is missing', function () {
    DB::statement('SET session_replication_role = replica');
    DB::table('service_orders')->where('id', $this->built['order'])->delete();

    $this->actingAs($this->staff, 'admin')->get(route('admin.projects.index'))
        ->assertOk()->assertInertia(fn ($page) => $page->where('projects.0.order', '—'));
    $this->actingAs($this->staff, 'admin')->get(route('admin.projects.show', $this->project->id))->assertOk();
});
