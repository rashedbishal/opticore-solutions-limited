<?php

use App\Models\Admin;
use App\Models\StaffNotice;
use App\Support\AgencySettings;
use App\Support\Projects\ProjectAlerts;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    // The usual timings, so the test does not depend on the environment.
    AgencySettings::set('projects.alerts.due_soon_days', 1);
    AgencySettings::set('projects.alerts.due_soon_days_high', 2);
    AgencySettings::set('projects.alerts.due_soon_days_critical', 3);
    AgencySettings::set('projects.alerts.overdue_escalate_after_days', 3);
    AgencySettings::set('projects.alerts.overdue_escalate_after_days_high', 1);
    AgencySettings::set('projects.alerts.overdue_escalate_after_days_critical', 0);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->department = insertRow('departments');
    [$this->account, $this->employee] = staffMember(departmentId: $this->department);
});

/** One task of the given priority, due on the given date, given to the employee. */
function alertTask($test, string $title, string $priority, string $due): void
{
    $built = projectWithTask($test->department);

    DB::table('project_tasks')->where('id', $built['task'])->update(['title' => $title, 'priority' => $priority, 'due_on' => $due]);
    DB::table('project_task_assignees')->insert(['project_task_id' => $built['task'], 'employee_id' => $test->employee->id, 'created_at' => now(), 'updated_at' => now()]);
}

function noticeTitles(): array
{
    return StaffNotice::query()->pluck('title')->all();
}

it('gives a task priority medium unless told otherwise', function () {
    $built = projectWithTask();

    expect(DB::table('project_tasks')->where('id', $built['task'])->value('priority'))->toBe('medium');
});

it('warns about critical tasks three days ahead but medium ones only the day before', function () {
    alertTask($this, 'Critical job', 'critical', now()->addDays(3)->toDateString());
    alertTask($this, 'Medium job', 'medium', now()->addDays(3)->toDateString());

    app(ProjectAlerts::class)->run();

    expect(noticeTitles())->toContain('Task due soon: Critical job')->not->toContain('Task due soon: Medium job');
});

it('warns about high priority tasks two days ahead', function () {
    alertTask($this, 'High job', 'high', now()->addDays(2)->toDateString());
    alertTask($this, 'Low job', 'low', now()->addDays(2)->toDateString());

    app(ProjectAlerts::class)->run();

    expect(noticeTitles())->toContain('Task due soon: High job')->not->toContain('Task due soon: Low job');
});

it('escalates a high priority task a day after it was due but waits three days for a medium one', function () {
    alertTask($this, 'High late', 'high', now()->subDays(1)->toDateString());
    alertTask($this, 'Medium late', 'medium', now()->subDays(1)->toDateString());

    app(ProjectAlerts::class)->run();

    expect(noticeTitles())->toContain('Still late: High late')->not->toContain('Still late: Medium late');
});

it('escalates a critical task the day it is overdue and a medium one after the usual days', function () {
    alertTask($this, 'Critical late', 'critical', now()->subDay()->toDateString());
    alertTask($this, 'Medium old', 'medium', now()->subDays(3)->toDateString());

    app(ProjectAlerts::class)->run();

    expect(noticeTitles())->toContain('Still late: Critical late', 'Still late: Medium old');
});

it('only tells people about the same task once', function () {
    alertTask($this, 'Critical job', 'critical', now()->addDays(1)->toDateString());

    app(ProjectAlerts::class)->run();
    $first = StaffNotice::query()->count();
    app(ProjectAlerts::class)->run();

    expect(StaffNotice::query()->count())->toBe($first);
});
