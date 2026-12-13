<?php

use App\Models\Admin;
use App\Support\Finance\RevenueAllocations;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->allocations = app(RevenueAllocations::class);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->built = projectWithTask(orderTotal: '1000.00');
    $this->project = $this->built['project'];
    $this->a = $this->built['sub'];
    $this->b = (string) Str::ulid();
    DB::table('sub_projects')->insert(['id' => $this->b, 'project_id' => $this->project->id, 'name' => 'Second', 'department_id' => insertRow('departments'), 'approval' => 'approved', 'created_at' => now(), 'updated_at' => now()]);
});

it('saves shares by percent and fixed amount that add up to the order', function () {
    $version = $this->allocations->save($this->project, [
        ['sub_project_id' => $this->a, 'mode' => 'percent', 'value' => 60],
        ['sub_project_id' => $this->b, 'mode' => 'amount', 'value' => 400],
    ], null, $this->boss);

    $current = $this->allocations->current($this->project->id);

    expect($version)->toBe(1)
        ->and(collect($current['lines'])->pluck('amount', 'sub_project_id')->map(fn ($v) => (float) $v)->all())->toBe([$this->a => 600.0, $this->b => 400.0]);
});

it('refuses shares that do not add up to the order total', function () {
    $this->allocations->save($this->project, [['sub_project_id' => $this->a, 'mode' => 'percent', 'value' => 60]], null, $this->boss);
})->throws(ValidationException::class);

it('refuses a share for a sub-project of another project', function () {
    $other = projectWithTask();

    $this->allocations->save($this->project, [['sub_project_id' => $other['sub'], 'mode' => 'percent', 'value' => 100]], null, $this->boss);
})->throws(ValidationException::class);

it('refuses two shares for the same sub-project', function () {
    $this->allocations->save($this->project, [
        ['sub_project_id' => $this->a, 'mode' => 'percent', 'value' => 50],
        ['sub_project_id' => $this->a, 'mode' => 'percent', 'value' => 50],
    ], null, $this->boss);
})->throws(ValidationException::class);

it('needs a reason for every change after the first and keeps each version', function () {
    $first = [['sub_project_id' => $this->a, 'mode' => 'percent', 'value' => 50], ['sub_project_id' => $this->b, 'mode' => 'percent', 'value' => 50]];
    $this->allocations->save($this->project, $first, null, $this->boss);

    expect(fn () => $this->allocations->save($this->project, $first, '', $this->boss))->toThrow(ValidationException::class);

    $second = $this->allocations->save($this->project, [['sub_project_id' => $this->a, 'mode' => 'percent', 'value' => 70], ['sub_project_id' => $this->b, 'mode' => 'percent', 'value' => 30]], 'scope grew', $this->boss);

    expect($second)->toBe(2)
        ->and($this->allocations->current($this->project->id)['version'])->toBe(2)
        ->and($this->allocations->history($this->project->id))->toHaveCount(2)
        ->and(DB::table('revenue_allocation_lines')->count())->toBe(4);
});

it('puts a few cents of rounding on the biggest share so the total still matches', function () {
    $built = projectWithTask(orderTotal: '100.00');
    $c = (string) Str::ulid();
    DB::table('sub_projects')->insert(['id' => $c, 'project_id' => $built['project']->id, 'name' => 'Third', 'department_id' => insertRow('departments'), 'approval' => 'approved', 'created_at' => now(), 'updated_at' => now()]);
    $d = (string) Str::ulid();
    DB::table('sub_projects')->insert(['id' => $d, 'project_id' => $built['project']->id, 'name' => 'Fourth', 'department_id' => insertRow('departments'), 'approval' => 'approved', 'created_at' => now(), 'updated_at' => now()]);

    $this->allocations->save($built['project'], [
        ['sub_project_id' => $built['sub'], 'mode' => 'percent', 'value' => 33.33],
        ['sub_project_id' => $c, 'mode' => 'percent', 'value' => 33.33],
        ['sub_project_id' => $d, 'mode' => 'percent', 'value' => 33.34],
    ], null, $this->boss);

    $sum = collect($this->allocations->current($built['project']->id)['lines'])->sum(fn ($l) => (float) $l->amount);

    expect(round($sum, 2))->toBe(100.0);
});

it('lets only accounting staff or Super Admins change the shares', function () {
    $outsider = Admin::factory()->withPermissions(['expenses'])->create();
    $accountant = Admin::factory()->withPermissions(['accounting'])->create();

    expect($this->allocations->mayEdit($outsider))->toBeFalse()
        ->and($this->allocations->mayEdit($accountant))->toBeTrue()
        ->and(fn () => $this->allocations->save($this->project, [['sub_project_id' => $this->a, 'mode' => 'percent', 'value' => 100]], null, $outsider))->toThrow(ValidationException::class);
});

it('saves through the project screen only for people with accounting access', function () {
    $outsider = Admin::factory()->withPermissions(['projects'])->create();
    $url = route('admin.projects.allocation.save', $this->project->id);
    $payload = ['lines' => [['sub_project_id' => $this->a, 'mode' => 'percent', 'value' => 100]]];

    $this->actingAs($outsider, 'admin')->put($url, $payload)->assertSessionHasErrors('allocation');

    expect(DB::table('revenue_allocations')->count())->toBe(0);
});

it('lets accounting staff with project access save through the project screen', function () {
    $accountant = Admin::factory()->withPermissions(['projects', 'accounting'])->create();
    $payload = ['lines' => [['sub_project_id' => $this->a, 'mode' => 'percent', 'value' => 100]]];

    $this->actingAs($accountant, 'admin')->put(route('admin.projects.allocation.save', $this->project->id), $payload)->assertSessionHasNoErrors();

    expect(DB::table('revenue_allocations')->count())->toBe(1);
});
