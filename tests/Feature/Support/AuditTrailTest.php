<?php

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Brand;
use App\Models\Concerns\Auditable;
use App\Models\User;
use App\Support\Audit\AuditLogger;

// Test-only subclasses: the trait is not attached to any production model yet.
class AuditedBrand extends Brand
{
    use Auditable;

    protected $table = 'brands';
}

class AuditedAdmin extends Admin
{
    use Auditable;

    protected $table = 'admins';
}

// The subclasses have no factories of their own, so build the attributes
// with the parent's factory and save through the audited subclass.
function auditedBrand(array $overrides = []): AuditedBrand
{
    $model = new AuditedBrand;
    $model->forceFill(Brand::factory()->make($overrides)->getAttributes())->save();

    return $model;
}

function auditedAdmin(): AuditedAdmin
{
    $model = new AuditedAdmin;
    $model->forceFill(Admin::factory()->make()->getAttributes())->save();

    return $model;
}

it('records create, update and delete in the audited model database', function () {
    $brand = auditedBrand(['name' => 'Acme']);
    $brand->update(['name' => 'Acme Ltd']);
    $brand->delete();

    $logs = AuditLog::on('pgsql')->where('auditable_id', (string) $brand->getKey())->oldest('occurred_at')->get();

    expect($logs->pluck('action')->all())->toBe(['created', 'updated', 'deleted'])
        ->and($logs[1]->old_values)->toBe(['name' => 'Acme'])
        ->and($logs[1]->new_values)->toBe(['name' => 'Acme Ltd'])
        ->and($logs[0]->actor_type)->toBeNull();
});

it('writes staff audit records to the admin database, not the main one', function () {
    $admin = auditedAdmin();

    expect(AuditLog::on('admin')->where('auditable_id', (string) $admin->getKey())->count())->toBe(1)
        ->and(AuditLog::on('pgsql')->where('auditable_id', (string) $admin->getKey())->count())->toBe(0);
});

it('never copies secrets into the trail', function () {
    $admin = auditedAdmin();
    $admin->update(['password' => 'Another-Passw0rd!x']);

    $log = AuditLog::on('admin')->where('action', 'updated')->firstOrFail();

    expect($log->new_values['password'])->toBe('[redacted]')
        ->and($log->old_values['password'])->toBe('[redacted]');
});

it('skips saves that change nothing but the timestamp', function () {
    $brand = auditedBrand();
    $brand->touch();

    expect(AuditLog::on('pgsql')->where('auditable_id', (string) $brand->getKey())->count())->toBe(1);
});

it('snapshots the signed-in admin as the actor', function () {
    $actor = Admin::factory()->create();
    $this->actingAs($actor, 'admin');

    $brand = auditedBrand();

    $log = AuditLog::on('pgsql')->where('auditable_id', (string) $brand->getKey())->firstOrFail();

    expect($log->actor_type)->toBe('admin')
        ->and($log->actor_id)->toBe($actor->getKey())
        ->and($log->actor_name)->toBe($actor->name);
});

it('snapshots a signed-in customer as the actor', function () {
    $customer = User::factory()->create();
    $this->actingAs($customer, 'web');

    $brand = auditedBrand();

    expect(AuditLog::on('pgsql')->where('auditable_id', (string) $brand->getKey())->value('actor_type'))->toBe('user');
});

it('records a reason and a view when asked', function () {
    $brand = auditedBrand();

    $brand->writeAudit('updated', ['name' => 'a'], ['name' => 'b'], 'Client sent footage late');
    app(AuditLogger::class)->viewed($brand);

    $logs = $brand->auditLogs()->get();

    expect($logs->pluck('action')->all())->toContain('viewed')
        ->and($logs->firstWhere('reason', 'Client sent footage late'))->not->toBeNull();
});

it('refuses to change or delete an audit record', function () {
    $brand = auditedBrand();
    $log = AuditLog::on('pgsql')->where('auditable_id', (string) $brand->getKey())->firstOrFail();

    expect(fn () => $log->update(['action' => 'x']))->toThrow(LogicException::class)
        ->and(fn () => $log->delete())->toThrow(LogicException::class);
});

it('stores times as the app clock, even when the database session uses another timezone', function () {
    $brand = auditedBrand();

    $log = AuditLog::on('pgsql')->where('auditable_id', (string) $brand->getKey())->firstOrFail();

    // The test database runs in Asia/Dhaka while the app runs in UTC: a
    // timestamptz column would come back six hours off.
    expect(abs($log->occurred_at->diffInSeconds(now())))->toBeLessThan(5);
});
