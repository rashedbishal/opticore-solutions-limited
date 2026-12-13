<?php

use App\Models\ProjectTask;
use App\Models\StaffNotice;
use App\Support\Projects\Assignments;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Mail::fake();
    $this->assignments = app(Assignments::class);
    $this->department = insertRow('departments');
    [$this->leaderAccount, $this->leader] = staffMember(departmentId: $this->department);
    DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->leader->id]);
    [$this->oneAccount, $this->one] = staffMember(departmentId: $this->department);
    [$this->twoAccount, $this->two] = staffMember(departmentId: $this->department);
    $this->built = projectWithTask($this->department);
    $this->task = ProjectTask::query()->with('subProject')->findOrFail($this->built['task']);
});

it('needs no reason the first time a task gets people', function () {
    expect($this->assignments->changeTask($this->task, [$this->one->id], null, 'Boss'))->toBeTrue();

    expect(DB::table('project_task_assignees')->where('project_task_id', $this->task->id)->pluck('employee_id')->all())->toBe([$this->one->id]);
});

it('needs a reason once someone already has the task', function () {
    $this->assignments->changeTask($this->task, [$this->one->id], null, 'Boss');

    $this->assignments->changeTask($this->task->fresh(), [$this->two->id], null, 'Boss');
})->throws(ValidationException::class);

it('logs old and new people, who changed it and why', function () {
    $this->assignments->changeTask($this->task, [$this->one->id], null, 'Boss');
    $this->assignments->changeTask($this->task->fresh(), [$this->two->id], 'on leave', 'Boss');

    $row = DB::table('assignment_changes')->where('subject_id', $this->task->id)->orderByDesc('id')->first();

    expect($row->from_names)->toBe($this->one->full_name)
        ->and($row->to_names)->toBe($this->two->full_name)
        ->and($row->reason)->toBe('on leave')
        ->and($row->changed_by_name)->toBe('Boss');
});

it('tells the old person, the new person and the Team Leader', function () {
    $this->assignments->changeTask($this->task, [$this->one->id], null, 'Boss');
    StaffNotice::query()->delete();

    $this->assignments->changeTask($this->task->fresh(), [$this->two->id], 'on leave', 'Boss');

    $told = StaffNotice::query()->pluck('admin_id')->all();

    expect($told)->toContain($this->oneAccount->getKey(), $this->twoAccount->getKey(), $this->leaderAccount->getKey());
});

it('changes nothing when the same people are given again', function () {
    $this->assignments->changeTask($this->task, [$this->one->id], null, 'Boss');

    expect($this->assignments->changeTask($this->task->fresh(), [$this->one->id], null, 'Boss'))->toBeFalse()
        ->and(DB::table('assignment_changes')->count())->toBe(1);
});

it('rejects people who are not active employees', function () {
    DB::connection('admin')->table('employees')->where('id', $this->one->id)->update(['status' => 'former']);

    $this->assignments->changeTask($this->task, [$this->one->id], null, 'Boss');
})->throws(ValidationException::class);

it('logs a Project Manager change the same way and needs a reason to replace one', function () {
    $project = $this->built['project'];

    $this->assignments->changePm($project, $this->one->id, null, 'Boss');
    $project->refresh();

    expect(fn () => $this->assignments->changePm($project, $this->two->id, null, 'Boss'))->toThrow(ValidationException::class);

    $this->assignments->changePm($project, $this->two->id, 'workload', 'Boss');

    expect($project->refresh()->pm_employee_id)->toBe($this->two->id)
        ->and(DB::table('assignment_changes')->where('subject_type', 'project_pm')->count())->toBe(2);
});

it('lists the history of a task oldest first', function () {
    $this->assignments->changeTask($this->task, [$this->one->id], null, 'Boss');
    $this->assignments->changeTask($this->task->fresh(), [$this->two->id], 'on leave', 'Boss');

    $lines = $this->assignments->history('task', [$this->task->id])[$this->task->id];

    expect($lines)->toHaveCount(2)->and($lines[1])->toContain('on leave');
});
