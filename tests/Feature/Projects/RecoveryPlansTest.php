<?php

use App\Models\Admin;
use App\Models\ProjectRecoveryAction;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Projects\RecoveryPlans;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Mail::fake();
    $this->plans = app(RecoveryPlans::class);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->department = insertRow('departments');
    [$this->leaderAccount, $this->leader] = staffMember(departmentId: $this->department);
    DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->leader->id]);
    [$this->pmAccount, $this->pm] = staffMember();
    [$this->otherAccount] = staffMember();
    $this->built = projectWithTask($this->department, ['pm_employee_id' => $this->pm->id, 'due_on' => '2026-12-20', 'original_due_on' => '2026-12-20']);
    $this->project = $this->built['project'];
});

function approvePlan($test, $plan, Admin $by): void
{
    $approval = app(RecoveryPlans::class)->approvalFor($plan);

    app(ApprovalEngine::class)->approve($approval, $by, 'ok');
    app(RecoveryPlans::class)->sync($plan);
}

it('lets a Team Leader of one of the project\'s departments, or a Super Admin, write a plan', function () {
    expect($this->plans->mayWrite($this->project, $this->leaderAccount))->toBeTrue()
        ->and($this->plans->mayWrite($this->project, $this->boss))->toBeTrue()
        ->and($this->plans->mayWrite($this->project, $this->pmAccount))->toBeFalse()
        ->and($this->plans->mayWrite($this->project, $this->otherAccount))->toBeFalse();
});

it('refuses a plan from someone who may not write one', function () {
    $this->plans->submit($this->project, $this->otherAccount, 'late', null, null, null, [['title' => 'x']]);
})->throws(ValidationException::class);

it('needs at least one action', function () {
    $this->plans->submit($this->project, $this->boss, 'late', null, null, null, []);
})->throws(ValidationException::class);

it('keeps the cause, the actions and the figures, and waits for approval', function () {
    $plan = $this->plans->submit($this->project, $this->leaderAccount, 'editor left', '2027-01-10', '500', '12', [
        ['title' => 'Hire a freelancer', 'owner_employee_id' => $this->leader->id, 'due_on' => '2026-12-18'],
        ['title' => 'Re-plan the cut'],
    ]);

    expect($plan->status)->toBe('pending')
        ->and($plan->new_target_on->toDateString())->toBe('2027-01-10')
        ->and($plan->extra_cost)->toBe('500.00')
        ->and($plan->actions)->toHaveCount(2);
});

it('allows only one plan waiting at a time', function () {
    $this->plans->submit($this->project, $this->boss, 'one', null, null, null, [['title' => 'a']]);

    $this->plans->submit($this->project, $this->boss, 'two', null, null, null, [['title' => 'b']]);
})->throws(ValidationException::class);

it('sends a plan with a new date or extra cost to a Super Admin', function () {
    $dated = $this->plans->submit($this->project, $this->leaderAccount, 'late', '2027-01-10', null, null, [['title' => 'a']]);

    expect($this->plans->approvalFor($dated)->steps->first()->rule)->toBe('super_admin');
});

it('sends a plan that only moves work to another Team Leader on the project, or a Super Admin if there is none', function () {
    $alone = $this->plans->submit($this->project, $this->leaderAccount, 'busy', null, null, null, [['title' => 'a']]);

    expect($this->plans->approvalFor($alone)->steps->first()->rule)->toBe('super_admin');

    // A second department with its own Team Leader joins the project.
    $other = insertRow('departments');
    [$secondAccount, $second] = staffMember(departmentId: $other);
    DB::connection('admin')->table('departments')->where('id', $other)->update(['team_leader_employee_id' => $second->id]);
    DB::table('sub_projects')->insert(['id' => (string) Str::ulid(), 'project_id' => $this->project->id, 'name' => 'Second', 'department_id' => $other, 'approval' => 'approved', 'created_at' => now(), 'updated_at' => now()]);
    $alone->update(['status' => 'rejected']);

    $plan = $this->plans->submit($this->project, $this->leaderAccount, 'busy again', null, null, null, [['title' => 'a']]);

    expect($this->plans->approvalFor($plan)->steps->first()->rule)->toBe('admin:'.$secondAccount->getKey());
});

it('does not apply a plan that is not approved yet', function () {
    $plan = $this->plans->submit($this->project, $this->boss, 'late', '2027-01-10', null, null, [['title' => 'a']]);

    $this->plans->apply($plan, $this->boss);
})->throws(ValidationException::class);

it('lets only the Project Manager or a Super Admin apply the date, and logs the move', function () {
    $plan = $this->plans->submit($this->project, $this->leaderAccount, 'late', '2027-01-10', null, null, [['title' => 'a']]);
    $second = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    approvePlan($this, $plan, $second);

    expect($plan->refresh()->status)->toBe('approved')
        ->and(fn () => $this->plans->apply($plan, $this->otherAccount))->toThrow(ValidationException::class);

    $this->plans->apply($plan, $this->pmAccount);

    $this->project->refresh();
    $change = DB::table('deadline_changes')->where('source', 'recovery')->first();

    expect($plan->refresh()->status)->toBe('applied')
        ->and($this->project->due_on->toDateString())->toBe('2027-01-10')
        ->and(substr((string) $this->project->getAttribute('original_due_on'), 0, 10))->toBe('2026-12-20')
        ->and($change->reason)->toContain('late');
});

it('does not let the Project Manager apply a date on a project that only a Super Admin may move', function () {
    $this->project->update(['deadline_rule' => 'super_admin']);
    $plan = $this->plans->submit($this->project->refresh(), $this->leaderAccount, 'late', '2027-01-10', null, null, [['title' => 'a']]);
    approvePlan($this, $plan, Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]));

    expect($this->plans->mayApply($this->project->refresh(), $this->pmAccount))->toBeFalse()
        ->and($this->plans->mayApply($this->project, $this->boss))->toBeTrue();
});

it('marks a rejected plan rejected and lets a new one be written', function () {
    $plan = $this->plans->submit($this->project, $this->boss, 'late', '2027-01-10', null, null, [['title' => 'a']]);
    $approval = $this->plans->approvalFor($plan);
    app(ApprovalEngine::class)->reject($approval, Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]), 'no');
    $this->plans->sync($plan);

    expect($plan->refresh()->status)->toBe('rejected');

    $this->plans->submit($this->project, $this->boss, 'again', null, null, null, [['title' => 'b']]);

    expect(DB::table('project_recovery_plans')->count())->toBe(2);
});

it('lets the action owner, the writer or a manager tick an action, and nobody else', function () {
    $plan = $this->plans->submit($this->project, $this->leaderAccount, 'late', null, null, null, [['title' => 'a', 'owner_employee_id' => $this->pm->id]]);
    $action = ProjectRecoveryAction::query()->firstOrFail();

    expect(fn () => $this->plans->tick($action, true, $this->otherAccount))->toThrow(ValidationException::class);

    $this->plans->tick($action, true, $this->pmAccount);
    expect($action->refresh()->done_at)->not->toBeNull();

    $this->plans->tick($action, false, $this->leaderAccount);
    expect($action->refresh()->done_at)->toBeNull();
});
