<?php

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\AuditLog;
use App\Models\Brand;
use App\Support\Approvals\ApprovalEngine;

beforeEach(function () {
    $this->engine = app(ApprovalEngine::class);
    $this->mother = Admin::factory()->create(['name' => 'Mother']);
    $this->superOne = Admin::factory()->fullAccess()->create(['name' => 'Super One']);
    $this->superTwo = Admin::factory()->fullAccess()->create(['name' => 'Super Two']);
    $this->finance = Admin::factory()->withPermissions(['transactions'])->create(['name' => 'Finance']);
    $this->staff = Admin::factory()->regular()->create(['name' => 'Staff']);
    $this->subject = Brand::factory()->create();
});

it('creates a pending request with the first step open and the rest waiting', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->staff, ['permission:transactions', 'super_admin'], 'Taxi');

    expect($request->status)->toBe('pending')
        ->and($request->steps->pluck('status')->all())->toBe(['pending', 'waiting'])
        ->and($request->requester_name)->toBe('Staff')
        ->and($request->reason)->toBe('Taxi');
});

it('walks the chain in order and approves when every step is approved', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->staff, ['permission:transactions', 'super_admin']);

    $request = $this->engine->approve($request, $this->finance, 'ok');
    expect($request->status)->toBe('pending')
        ->and($request->steps->pluck('status')->all())->toBe(['approved', 'pending']);

    $request = $this->engine->approve($request, $this->superOne);
    expect($request->status)->toBe('approved')
        ->and($request->decided_at)->not->toBeNull();
});

it('rejects the whole request as soon as one step is rejected', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->staff, ['permission:transactions', 'super_admin']);

    $request = $this->engine->reject($request, $this->finance, 'No receipt');

    expect($request->status)->toBe('rejected')
        ->and($request->steps->pluck('status')->all())->toBe(['rejected', 'waiting']);
});

it('only lets someone who matches the step decide it', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->staff, ['permission:transactions']);

    expect(fn () => $this->engine->approve($request, $this->staff))->toThrow(LogicException::class);
});

it('does not let the approver of an earlier step decide a later one they are not eligible for', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->staff, ['permission:transactions', 'super_admin']);
    $request = $this->engine->approve($request, $this->finance);

    expect(fn () => $this->engine->approve($request, $this->finance))->toThrow(LogicException::class)
        ->and($request->fresh()->status)->toBe('pending');
});

it('never lets someone approve their own request, falling back to the Super Admins', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->finance, ['permission:transactions']);
    $step = $request->steps->first();

    expect($this->engine->canDecide($request, $step, $this->finance))->toBeFalse()
        ->and($this->engine->eligibleApprovers($request, $step)->pluck('id')->sort()->values()->all())
        ->toBe(collect([$this->superOne->id, $this->superTwo->id])->sort()->values()->all());
});

it('sends a Super Admin own request to the mother admin, not to other Super Admins', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->superOne, ['super_admin']);
    $step = $request->steps->first();

    expect($this->engine->eligibleApprovers($request, $step)->pluck('id')->all())->toBe([$this->mother->id])
        ->and($this->engine->canDecide($request, $step, $this->superTwo))->toBeFalse();
});

it('sends a request to the Super Admins when nobody holds the permission', function () {
    $request = $this->engine->request($this->subject, 'leave', $this->staff, ['permission:no-one-has-this']);

    expect($this->engine->eligibleApprovers($request, $request->steps->first())->pluck('id')->sort()->values()->all())
        ->toBe(collect([$this->superOne->id, $this->superTwo->id])->sort()->values()->all());
});

it('lets the mother admin decide any step and records it as an override', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->staff, ['permission:transactions']);

    $request = $this->engine->approve($request, $this->mother, 'urgent');

    expect($request->status)->toBe('approved')
        ->and($request->steps->first()->is_override)->toBeTrue();
});

it('lets the mother admin approve their own request because nobody is above them', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->mother, ['mother_admin']);

    expect($this->engine->canDecide($request, $request->steps->first(), $this->mother))->toBeTrue();
});

it('lets only the requester or the mother admin cancel', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->staff, ['super_admin']);

    expect(fn () => $this->engine->cancel($request, $this->superOne))->toThrow(LogicException::class);

    $request = $this->engine->cancel($request, $this->staff);

    expect($request->status)->toBe('cancelled')
        ->and(fn () => $this->engine->approve($request, $this->superOne))->toThrow(LogicException::class);
});

it('keeps the approval in the same database as its subject', function () {
    $this->engine->request($this->subject, 'expense', $this->staff, ['super_admin']);
    $this->engine->request($this->staff, 'leave', $this->staff, ['super_admin']);

    expect(ApprovalRequest::on('pgsql')->count())->toBe(1)
        ->and(ApprovalRequest::on('admin')->count())->toBe(1)
        ->and(ApprovalStep::on('admin')->count())->toBe(1);
});

it('rejects unknown rules and empty chains', function () {
    expect(fn () => $this->engine->request($this->subject, 'x', $this->staff, ['everyone']))->toThrow(InvalidArgumentException::class)
        ->and(fn () => $this->engine->request($this->subject, 'x', $this->staff, []))->toThrow(InvalidArgumentException::class);
});

it('writes the decisions to the audit trail', function () {
    $request = $this->engine->request($this->subject, 'expense', $this->staff, ['super_admin']);
    $this->engine->approve($request, $this->superOne);

    $actions = AuditLog::on('pgsql')
        ->where('auditable_type', $request->getMorphClass())
        ->where('auditable_id', $request->id)
        ->pluck('action')
        ->all();

    expect($actions)->toContain('created', 'updated');
});
