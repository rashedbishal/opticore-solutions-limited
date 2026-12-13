<?php

use App\Models\Admin;
use App\Models\AutomationRule;
use App\Models\StaffNotice;
use App\Support\Automation\Automation;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

beforeEach(function () {
    Mail::fake();
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
});

afterEach(fn () => Automation::setStopped(false));

function activeRule(string $trigger, int $threshold = 0, string $status = 'active'): AutomationRule
{
    return AutomationRule::create(['name' => "Rule {$trigger}", 'trigger' => $trigger, 'threshold' => $threshold, 'notify' => 'super_admins', 'status' => $status, 'created_by_name' => 'Boss']);
}

function noticed(string $needle): bool
{
    return StaffNotice::query()->where('title', 'like', "%{$needle}%")->exists();
}

it('knows the four new triggers', function () {
    expect(array_keys(Automation::TRIGGERS))->toContain('quotation_approved', 'subproject_approved', 'task_completed', 'client_approval_delay');
});

it('fires when a client has just approved a quotation, once', function () {
    activeRule('quotation_approved');
    DB::statement('SET session_replication_role = replica');
    $id = (string) Str::ulid();
    insertRow('quotations', ['id' => $id, 'reference' => 'QT-2026-0001', 'status' => 'approved', 'decided_at' => now()], 'pgsql');

    expect(app(Automation::class)->run())->toBe(1)
        ->and(noticed('QT-2026-0001'))->toBeTrue()
        ->and(app(Automation::class)->run())->toBe(0);
});

it('does not fire for a quotation approved before the look-back', function () {
    activeRule('quotation_approved', 2);
    DB::statement('SET session_replication_role = replica');
    insertRow('quotations', ['id' => (string) Str::ulid(), 'reference' => 'QT-2026-0002', 'status' => 'approved', 'decided_at' => now()->subHours(5)], 'pgsql');

    expect(app(Automation::class)->run())->toBe(0);
});

it('does not fire for a quotation that is not approved', function () {
    activeRule('quotation_approved');
    DB::statement('SET session_replication_role = replica');
    insertRow('quotations', ['id' => (string) Str::ulid(), 'reference' => 'QT-2026-0003', 'status' => 'sent', 'decided_at' => now()], 'pgsql');

    expect(app(Automation::class)->run())->toBe(0);
});

it('fires when a sub-project was just approved', function () {
    activeRule('subproject_approved');
    $built = projectWithTask();
    DB::table('sub_projects')->where('id', $built['sub'])->update(['approval' => 'approved', 'decided_at' => now(), 'name' => 'Colour grade']);

    expect(app(Automation::class)->run())->toBe(1)->and(noticed('Colour grade'))->toBeTrue();
});

it('does not fire for a sub-project still waiting', function () {
    activeRule('subproject_approved');
    $built = projectWithTask();
    DB::table('sub_projects')->where('id', $built['sub'])->update(['approval' => 'pending']);

    expect(app(Automation::class)->run())->toBe(0);
});

it('fires when a task moves to a finished status', function () {
    activeRule('task_completed');
    $built = projectWithTask();
    $done = DB::table('project_statuses')->insertGetId(['name' => 'Done', 'sort_order' => 9, 'is_finished' => true, 'created_at' => now(), 'updated_at' => now()]);
    DB::table('project_tasks')->where('id', $built['task'])->update(['status_id' => $done, 'updated_at' => now()]);

    expect(app(Automation::class)->run())->toBe(1)->and(noticed('Edit reel'))->toBeTrue();
});

it('does not fire for a task still open', function () {
    activeRule('task_completed');
    projectWithTask();

    expect(app(Automation::class)->run())->toBe(0);
});

it('fires when a released file has waited for the client too long', function () {
    activeRule('client_approval_delay', 3);
    $built = projectWithTask();
    $deliverable = insertRow('deliverables', ['id' => (string) Str::ulid(), 'project_id' => $built['project']->id, 'name' => 'Final reel'], 'pgsql');
    insertRow('deliverable_versions', ['id' => (string) Str::ulid(), 'deliverable_id' => $deliverable, 'version' => 1, 'released_at' => now()->subDays(5), 'client_decision' => null], 'pgsql');

    expect(app(Automation::class)->run())->toBe(1)->and(noticed('Final reel'))->toBeTrue();
});

it('does not fire for a file the client has decided on or that has not waited long', function () {
    activeRule('client_approval_delay', 3);
    $built = projectWithTask();
    $deliverable = insertRow('deliverables', ['id' => (string) Str::ulid(), 'project_id' => $built['project']->id, 'name' => 'Final reel'], 'pgsql');
    insertRow('deliverable_versions', ['id' => (string) Str::ulid(), 'deliverable_id' => $deliverable, 'version' => 1, 'released_at' => now()->subDays(5), 'client_decision' => 'approved'], 'pgsql');
    insertRow('deliverable_versions', ['id' => (string) Str::ulid(), 'deliverable_id' => $deliverable, 'version' => 2, 'released_at' => now()->subDay(), 'client_decision' => null], 'pgsql');

    expect(app(Automation::class)->run())->toBe(0);
});

it('does nothing for a rule that is still a draft or while automation is stopped', function () {
    activeRule('task_completed', 0, 'draft');
    activeRule('subproject_approved');
    $built = projectWithTask();
    DB::table('sub_projects')->where('id', $built['sub'])->update(['decided_at' => now()]);

    Automation::setStopped(true);

    expect(app(Automation::class)->run())->toBe(0);
});
