<?php

use App\Models\ProjectTask;
use App\Support\Projects\Deadlines;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->deadlines = app(Deadlines::class);
});

it('sets a first date without a reason and remembers it as the original', function () {
    $built = projectWithTask();

    expect($this->deadlines->change($built['project'], '2026-12-20', null, 'Ann'))->toBeTrue();

    $built['project']->refresh();

    expect($built['project']->due_on->toDateString())->toBe('2026-12-20')
        ->and(substr((string) $built['project']->getAttribute('original_due_on'), 0, 10))->toBe('2026-12-20')
        ->and(DB::table('deadline_changes')->count())->toBe(0);
});

it('needs a reason to move an existing date', function (?string $reason) {
    $built = projectWithTask(project: ['due_on' => '2026-12-20', 'original_due_on' => '2026-12-20']);

    $this->deadlines->change($built['project'], '2026-12-30', $reason, 'Ann');
})->with([[null], ['   ']])->throws(ValidationException::class);

it('logs who moved a date, why and from where, and keeps the first date', function () {
    $built = projectWithTask(project: ['due_on' => '2026-12-20', 'original_due_on' => '2026-12-20']);

    $this->deadlines->change($built['project'], '2027-01-05', 'client late', 'Ann');
    $this->deadlines->change($built['project']->refresh(), '2027-01-10', 'still late', 'Bob', 'extension');

    $built['project']->refresh();
    $rows = DB::table('deadline_changes')->orderBy('id')->get();

    expect(substr((string) $built['project']->getAttribute('original_due_on'), 0, 10))->toBe('2026-12-20')
        ->and($built['project']->due_on->toDateString())->toBe('2027-01-10')
        ->and($rows)->toHaveCount(2)
        ->and($rows[0]->from_due_on)->toBe('2026-12-20')
        ->and($rows[0]->to_due_on)->toBe('2027-01-05')
        ->and($rows[1]->source)->toBe('extension')
        ->and($rows[1]->changed_by_name)->toBe('Bob');
});

it('does nothing when the date does not change', function () {
    $built = projectWithTask(project: ['due_on' => '2026-12-20', 'original_due_on' => '2026-12-20']);

    expect($this->deadlines->change($built['project'], '2026-12-20', null, 'Ann'))->toBeFalse()
        ->and(DB::table('deadline_changes')->count())->toBe(0);
});

it('works the same for a task', function () {
    $built = projectWithTask();
    $task = ProjectTask::query()->findOrFail($built['task']);

    $this->deadlines->change($task, '2026-12-20', null, 'Ann');
    $this->deadlines->change($task->refresh(), '2026-12-24', 'review took longer', 'Ann');

    expect(DB::table('deadline_changes')->where('subject_type', 'task')->where('subject_id', $built['task'])->count())->toBe(1)
        ->and(substr((string) $task->refresh()->getAttribute('original_due_on'), 0, 10))->toBe('2026-12-20');
});

it('logs every date a hold shifted, on the project and its tasks, as the system', function () {
    $built = projectWithTask(project: ['due_on' => '2026-12-20', 'original_due_on' => '2026-12-20']);
    DB::table('project_tasks')->where('id', $built['task'])->update(['due_on' => '2026-12-12']);
    // The project's own date has already moved when a hold ends.
    $built['project']->update(['due_on' => '2026-12-23']);

    $this->deadlines->logShift($built['project']->refresh(), 3, 'hold', 'On hold for 3 day(s)');

    $project = DB::table('deadline_changes')->where('subject_type', 'project')->first();
    $task = DB::table('deadline_changes')->where('subject_type', 'task')->first();

    expect($project->from_due_on)->toBe('2026-12-20')
        ->and($project->to_due_on)->toBe('2026-12-23')
        ->and($task->from_due_on)->toBe('2026-12-12')
        ->and($task->to_due_on)->toBe('2026-12-15')
        ->and($task->changed_by_name)->toBe('The system')
        ->and($task->source)->toBe('hold');
});

it('writes nothing for a shift of no days', function () {
    $built = projectWithTask(project: ['due_on' => '2026-12-20']);

    $this->deadlines->logShift($built['project'], 0, 'hold', 'none');

    expect(DB::table('deadline_changes')->count())->toBe(0);
});

it('lists the history of a subject oldest first', function () {
    $built = projectWithTask(project: ['due_on' => '2026-12-20', 'original_due_on' => '2026-12-20']);

    $this->deadlines->change($built['project'], '2026-12-25', 'first', 'Ann');
    $this->deadlines->change($built['project']->refresh(), '2026-12-28', 'second', 'Ann');

    $lines = $this->deadlines->history('project', [$built['project']->id])[$built['project']->id];

    expect($lines)->toHaveCount(2)
        ->and($lines[0])->toContain('first')
        ->and($lines[1])->toContain('second');
});
