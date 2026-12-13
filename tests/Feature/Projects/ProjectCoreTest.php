<?php

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\ClosureRule;
use App\Models\Project;
use App\Models\ProjectStatus;
use App\Models\ProjectTask;
use App\Models\SubProject;
use App\Support\AgencySettings;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Projects\Closure;
use App\Support\Projects\ProjectRisk;
use App\Support\Projects\Projects;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Mail::fake();
    $this->projects = app(Projects::class);
    $this->first = ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->firstOrFail();
    $this->finished = ProjectStatus::query()->where('is_finished', true)->firstOrFail();
    $this->middle = ProjectStatus::query()->where('is_finished', false)->where('id', '!=', $this->first->id)->firstOrFail();
    $this->department = insertRow('departments');
    [$this->leaderAccount, $this->leader] = staffMember(departmentId: $this->department);
    DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->leader->id]);
    $this->built = projectWithTask($this->department);
    $this->project = $this->built['project'];
    DB::table('project_tasks')->where('id', $this->built['task'])->update(['status_id' => $this->first->id]);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
});

/** Another task in the same sub-project. */
function moreTask($test, string $title, float $hours, ?int $status = null): ProjectTask
{
    $id = (string) Str::ulid();
    DB::table('project_tasks')->insert(['id' => $id, 'sub_project_id' => $test->built['sub'], 'title' => $title, 'status_id' => $status ?? $test->first->id, 'estimated_hours' => $hours, 'created_at' => now(), 'updated_at' => now()]);

    return ProjectTask::query()->findOrFail($id);
}

describe('progress', function () {
    it('weighs finished work by its estimated hours', function () {
        DB::table('project_tasks')->where('id', $this->built['task'])->update(['status_id' => $this->finished->id, 'estimated_hours' => 2]);
        moreTask($this, 'Big one', 6);

        expect($this->projects->progress($this->project))->toBe(25);
    });

    it('is zero with no tasks and leaves a rejected sub-project out', function () {
        $empty = projectWithTask();
        DB::table('project_tasks')->where('sub_project_id', $empty['sub'])->delete();

        expect($this->projects->progress($empty['project']))->toBe(0);

        DB::table('sub_projects')->where('id', $this->built['sub'])->update(['approval' => 'rejected']);

        expect($this->projects->progress($this->project))->toBe(0);
    });
});

describe('who approves a sub-project', function () {
    beforeEach(fn () => DB::table('sub_projects')->where('id', $this->built['sub'])->update(['approval' => 'pending']));

    it('is the department\'s Team Leader, or a Super Admin', function () {
        $sub = SubProject::query()->findOrFail($this->built['sub']);
        [$stranger] = staffMember();

        expect($this->projects->mayDecide($sub, $this->leaderAccount))->toBeTrue()
            ->and($this->projects->mayDecide($sub, $this->boss))->toBeTrue()
            ->and($this->projects->mayDecide($sub, $stranger))->toBeFalse();
    });

    it('refuses a decision from someone else, and a second decision', function () {
        $sub = SubProject::query()->findOrFail($this->built['sub']);
        [$stranger] = staffMember();

        expect(fn () => $this->projects->decide($sub, true, null, $stranger))->toThrow(ValidationException::class);

        $this->projects->decide($sub, true, 'good', $this->leaderAccount);

        expect($sub->refresh()->approval)->toBe('approved')->and(fn () => $this->projects->decide($sub, false, null, $this->leaderAccount))->toThrow(ValidationException::class);
    });

    it('lets no one start work before approval, and no task be added after a rejection', function () {
        $sub = SubProject::query()->findOrFail($this->built['sub']);
        $task = ProjectTask::query()->findOrFail($this->built['task']);

        expect(fn () => $this->projects->setTaskStatus($task, $this->middle->id))->toThrow(ValidationException::class);

        $this->projects->decide($sub, false, 'no', $this->leaderAccount);

        expect(fn () => $this->projects->addTask($sub->refresh(), 'New', '2', null))->toThrow(ValidationException::class);
    });
});

describe('dependencies between tasks', function () {
    beforeEach(function () {
        $this->a = ProjectTask::query()->with('subProject')->findOrFail($this->built['task']);
        $this->b = moreTask($this, 'Second', 2)->load('subProject');
    });

    it('stops a task starting until the one before it has finished (finish to start)', function () {
        $this->projects->addDependency($this->b, $this->a->id, 'fs');

        expect(fn () => $this->projects->setTaskStatus($this->b, $this->middle->id))->toThrow(ValidationException::class);

        $this->a->update(['status_id' => $this->finished->id]);
        $this->projects->setTaskStatus($this->b->refresh(), $this->middle->id);

        expect($this->b->refresh()->status_id)->toBe($this->middle->id);
    });

    it('stops a task starting before another has started (start to start)', function () {
        $this->projects->addDependency($this->b, $this->a->id, 'ss');

        expect(fn () => $this->projects->setTaskStatus($this->b, $this->middle->id))->toThrow(ValidationException::class);

        $this->a->update(['status_id' => $this->middle->id]);
        $this->projects->setTaskStatus($this->b->refresh(), $this->middle->id);
    });

    it('stops a task finishing before another has finished (finish to finish)', function () {
        $this->projects->addDependency($this->b, $this->a->id, 'ff');
        $this->b->update(['status_id' => $this->middle->id]);

        expect(fn () => $this->projects->setTaskStatus($this->b->refresh(), $this->finished->id))->toThrow(ValidationException::class);

        $this->a->update(['status_id' => $this->finished->id]);
        $this->projects->setTaskStatus($this->b->refresh(), $this->finished->id);
    });

    it('stops a task finishing before another has started (start to finish)', function () {
        $this->projects->addDependency($this->b, $this->a->id, 'sf');

        expect(fn () => $this->projects->setTaskStatus($this->b, $this->finished->id))->toThrow(ValidationException::class);
    });

    it('refuses a loop, itself, another project\'s task and an unknown type', function () {
        $this->projects->addDependency($this->b, $this->a->id, 'fs');
        $other = ProjectTask::query()->with('subProject')->findOrFail(projectWithTask()['task']);

        expect(fn () => $this->projects->addDependency($this->a, $this->b->id, 'fs'))->toThrow(ValidationException::class)
            ->and(fn () => $this->projects->addDependency($this->a, $this->a->id, 'fs'))->toThrow(ValidationException::class)
            ->and(fn () => $this->projects->addDependency($this->a, $other->id, 'fs'))->toThrow(ValidationException::class)
            ->and(fn () => $this->projects->addDependency($this->a, $this->b->id, 'xx'))->toThrow(ValidationException::class);
    });

    it('can drop a dependency again', function () {
        $this->projects->addDependency($this->b, $this->a->id, 'fs');
        $this->projects->removeDependency($this->b, $this->a->id);

        $this->projects->setTaskStatus($this->b, $this->middle->id);

        expect($this->b->refresh()->status_id)->toBe($this->middle->id);
    });
});

describe('the project manager\'s workload', function () {
    it('warns once a manager is at the limit, not before, and not for the project itself', function () {
        AgencySettings::set('projects.pm_capacity', 1);
        [, $pm] = staffMember();
        $this->project->update(['pm_employee_id' => $pm->id]);

        expect($this->projects->capacityWarning($pm->id))->toContain('already manages 1')
            ->and($this->projects->capacityWarning($pm->id, $this->project->id))->toBeNull()
            ->and($this->projects->capacityWarning(null))->toBeNull();
    });
});

describe('delivering a project', function () {
    it('needs a Project Manager or Super Admin and a final file for everything', function () {
        [$pmAccount, $pm] = staffMember();
        [$stranger] = staffMember();
        $this->project->update(['pm_employee_id' => $pm->id]);

        expect(fn () => $this->projects->markDelivered($this->project, $stranger))->toThrow(ValidationException::class)
            ->and(fn () => $this->projects->markDelivered($this->project->refresh(), $pmAccount))->toThrow(ValidationException::class);
    });

    it('is recorded when every file has gone to the client', function () {
        $deliverable = insertRow('deliverables', ['id' => (string) Str::ulid(), 'project_id' => $this->project->id, 'name' => 'Final'], 'pgsql');
        insertRow('deliverable_versions', ['id' => (string) Str::ulid(), 'deliverable_id' => $deliverable, 'version' => 1, 'review' => 'approved', 'released_at' => now(), 'client_decision' => 'approved'], 'pgsql');

        $this->projects->markDelivered($this->project, $this->boss);

        expect($this->project->refresh()->delivered_at)->not->toBeNull()->and($this->project->delivered_by_name)->toBe($this->boss->name);
    });
});

describe('holds', function () {
    it('asks a Super Admin, starts when approved, and only one runs at a time', function () {
        $hold = $this->projects->requestHold($this->project, 'client away', $this->leaderAccount);

        expect($hold->status)->toBe('requested')
            ->and(fn () => $this->projects->requestHold($this->project, 'again', $this->leaderAccount))->toThrow(ValidationException::class);

        $approval = ApprovalRequest::query()->where('subject_id', $hold->id)->firstOrFail();
        app(ApprovalEngine::class)->approve($approval, $this->boss, 'ok');
        $this->projects->syncHold($hold->refresh());

        expect($hold->refresh()->status)->toBe('active')->and($hold->started_on)->not->toBeNull();
    });

    it('closes a refused hold without moving anything', function () {
        $hold = $this->projects->requestHold($this->project, 'client away', $this->leaderAccount);
        app(ApprovalEngine::class)->reject(ApprovalRequest::query()->where('subject_id', $hold->id)->firstOrFail(), $this->boss, 'no');

        $this->projects->syncHold($hold->refresh());

        expect($hold->refresh()->status)->toBe('rejected');
    });

    it('only ends a hold that is running', function () {
        $hold = $this->projects->requestHold($this->project, 'client away', $this->leaderAccount);

        $this->projects->endHold($hold);
    })->throws(ValidationException::class);

    it('starts at once for an unpaid invoice and blocks a second hold', function () {
        $hold = $this->projects->suspendForNonPayment($this->project, $this->boss);

        expect($hold->status)->toBe('active')->and(fn () => $this->projects->suspendForNonPayment($this->project, $this->boss))->toThrow(ValidationException::class);
    });
});

describe('waiting for the client', function () {
    it('starts once, then moves deadlines by the days waited when it ends', function () {
        DB::table('project_tasks')->where('id', $this->built['task'])->update(['due_on' => '2026-12-12']);
        $this->project->update(['due_on' => '2026-12-20', 'original_due_on' => '2026-12-20']);

        $this->projects->startClientWait($this->project, 'the logo files');

        expect(fn () => $this->projects->startClientWait($this->project->refresh(), 'again'))->toThrow(ValidationException::class);

        $this->project->forceFill(['waiting_on_client_since' => now()->subDays(4)->toDateString()])->save();

        expect($this->projects->endClientWait($this->project->refresh()))->toBe(4)
            ->and($this->project->refresh()->due_on->toDateString())->toBe('2026-12-24')
            ->and(DB::table('project_tasks')->where('id', $this->built['task'])->value('due_on'))->toBe('2026-12-16')
            ->and(DB::table('deadline_changes')->where('source', 'client_wait')->count())->toBe(2);
    });
});

describe('the risk score', function () {
    beforeEach(fn () => $this->risk = app(ProjectRisk::class));

    it('is low for a project on time', function () {
        expect($this->risk->for($this->project)['level'])->toBe('low');
    });

    it('counts late tasks, up to a limit', function () {
        foreach (range(1, 6) as $i) {
            moreTask($this, "Late {$i}", 1)->update(['due_on' => now()->subDays(3)->toDateString()]);
        }

        $risk = $this->risk->for($this->project);

        expect($risk['score'])->toBe(40)->and($risk['reasons'][0])->toContain('late task');
    });

    it('adds thirty points once the project is past its due date', function () {
        $this->project->update(['due_on' => now()->subDay()->toDateString()]);

        expect($this->risk->for($this->project->refresh()))->toMatchArray(['score' => 30, 'level' => 'medium']);
    });

    it('counts open problems raised by staff', function () {
        DB::table('project_task_flags')->insert(['project_task_id' => $this->built['task'], 'employee_id' => 1, 'employee_name' => 'Ann', 'reason' => 'Footage missing', 'created_at' => now(), 'updated_at' => now()]);

        expect($this->risk->for($this->project)['reasons'])->toContain('1 unanswered problem(s)');
    });

    it('reaches high when several things are wrong together', function () {
        $this->project->update(['due_on' => now()->subDay()->toDateString()]);
        foreach (range(1, 4) as $i) {
            moreTask($this, "Late {$i}", 1)->update(['due_on' => now()->subDays(3)->toDateString()]);
        }

        expect($this->risk->for($this->project->refresh())['level'])->toBe('high');
    });

    it('never goes above one hundred', function () {
        $this->project->update(['due_on' => now()->subDay()->toDateString()]);
        foreach (range(1, 9) as $i) {
            moreTask($this, "Late {$i}", 1)->update(['due_on' => now()->subDays(3)->toDateString()]);
            DB::table('project_task_flags')->insert(['project_task_id' => ProjectTask::query()->latest('created_at')->value('id'), 'employee_id' => 1, 'employee_name' => 'Ann', 'reason' => 'x', 'created_at' => now(), 'updated_at' => now()]);
        }

        expect($this->risk->for($this->project->refresh())['score'])->toBeLessThanOrEqual(100);
    });
});

describe('closing a project', function () {
    beforeEach(function () {
        $this->closure = app(Closure::class);
        [$this->pmAccount, $this->pm] = staffMember();
        $this->project->update(['pm_employee_id' => $this->pm->id, 'delivered_at' => now()]);
    });

    it('uses the standard checklist and Accounts as the authority when no rule is set', function () {
        $rule = $this->closure->rule($this->project);

        expect($rule['items'])->toBe(Closure::STANDARD_ITEMS)->and($rule['authority'])->toBe('accounts');
    });

    it('uses the rule for everything when one has no category', function () {
        ClosureRule::create(['category_id' => null, 'items' => ['Sign-off letter'], 'authority' => 'pm']);

        expect($this->closure->rule($this->project))->toBe(['items' => ['Sign-off letter'], 'authority' => 'pm']);
    });

    it('checks for itself that the project is delivered', function () {
        $this->project->update(['delivered_at' => null]);

        $delivered = collect($this->closure->automatic($this->project->refresh()))->firstWhere('label', 'Marked as delivered');

        expect($delivered['done'])->toBeFalse();
    });

    it('lets the authority for that kind of project close it, and nobody else', function () {
        ClosureRule::create(['category_id' => null, 'items' => ['Letter'], 'authority' => 'pm']);
        [$stranger] = staffMember();
        $accounts = Admin::factory()->withPermissions(['invoices'])->create();

        expect($this->closure->mayClose($this->project->refresh(), $this->pmAccount))->toBeTrue()
            ->and($this->closure->mayClose($this->project, $this->boss))->toBeTrue()
            ->and($this->closure->mayClose($this->project, $stranger))->toBeFalse()
            ->and($this->closure->mayClose($this->project, $accounts))->toBeFalse();
    });

    it('needs the whole checklist ticked and the system checks done', function () {
        ClosureRule::create(['category_id' => null, 'items' => ['Letter', 'Archive'], 'authority' => 'pm']);

        expect(fn () => $this->closure->close($this->project->refresh(), ['Letter'], $this->pmAccount))->toThrow(ValidationException::class);

        $this->closure->close($this->project, ['Letter', 'Archive'], $this->pmAccount);

        expect($this->project->refresh()->getAttribute('closed_at'))->not->toBeNull();
    });

    it('will not close an undelivered project', function () {
        ClosureRule::create(['category_id' => null, 'items' => ['Letter'], 'authority' => 'pm']);
        $this->project->update(['delivered_at' => null]);

        $this->closure->close($this->project->refresh(), ['Letter'], $this->pmAccount);
    })->throws(ValidationException::class);

    it('will not close twice, and takes nothing new once closed', function () {
        ClosureRule::create(['category_id' => null, 'items' => ['Letter'], 'authority' => 'pm']);
        $this->closure->close($this->project->refresh(), ['Letter'], $this->pmAccount);

        expect(fn () => $this->closure->close($this->project->refresh(), ['Letter'], $this->pmAccount))->toThrow(ValidationException::class)
            ->and(fn () => $this->projects->addSubProject($this->project->refresh(), 'More work', $this->department))->toThrow(ValidationException::class);
    });

    it('can be reopened only by a Super Admin, with the reason on the audit log', function () {
        ClosureRule::create(['category_id' => null, 'items' => ['Letter'], 'authority' => 'pm']);
        $this->closure->close($this->project->refresh(), ['Letter'], $this->pmAccount);

        expect(fn () => $this->closure->reopen($this->project->refresh(), 'oops', $this->pmAccount))->toThrow(ValidationException::class);

        $this->closure->reopen($this->project, 'client added scope', $this->boss);

        expect($this->project->refresh()->getAttribute('closed_at'))->toBeNull();
    });
});
