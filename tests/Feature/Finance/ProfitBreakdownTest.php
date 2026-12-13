<?php

use App\Models\Admin;
use App\Support\Finance\ProfitBreakdown;
use App\Support\Finance\RevenueAllocations;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    DB::connection('admin')->table('departments')->delete();
    $this->design = insertRow('departments', ['name' => 'Design', 'is_active' => true]);
    $this->video = insertRow('departments', ['name' => 'Video', 'is_active' => true]);
    $this->built = projectWithTask($this->design, orderTotal: '1000.00');
    $this->project = $this->built['project'];
    $this->second = (string) Str::ulid();
    DB::table('sub_projects')->insert(['id' => $this->second, 'project_id' => $this->project->id, 'name' => 'Video part', 'department_id' => $this->video, 'approval' => 'approved', 'created_at' => now(), 'updated_at' => now()]);
});

/** Money received for the order, as a payment on one of its invoices. */
function paid($test, string $amount, string $date = '2026-03-10'): void
{
    $invoice = (string) Str::ulid();
    insertRow('invoices', ['id' => $invoice, 'company_id' => $test->project->company_id, 'service_order_id' => $test->built['order'], 'position' => (int) DB::table('invoices')->where('service_order_id', $test->built['order'])->max('position') + 1, 'label' => 'Advance', 'currency' => 'BDT', 'percent' => 100, 'amount' => $amount, 'vat_amount' => 0], 'pgsql');
    insertRow('invoice_payments', ['id' => (string) Str::ulid(), 'receipt_reference' => 'RC-'.Str::random(6), 'invoice_id' => $invoice, 'company_id' => $test->project->company_id, 'method' => 'cash', 'amount' => $amount, 'received_on' => $date], 'pgsql');
}

function views(string $from = '2026-01-01', string $to = '2026-12-31'): array
{
    return collect(app(ProfitBreakdown::class)->for($from, $to))->map(fn ($rows) => collect($rows)->keyBy('name'))->all();
}

it('counts income when the money arrives, in the month it arrived', function () {
    paid($this, '400', '2026-03-10');
    paid($this, '600', '2026-04-02');

    $months = views()['month'];

    expect($months['2026-03']['income'])->toBe('400.00')->and($months['2026-04']['income'])->toBe('600.00');
});

it('leaves out money received outside the period', function () {
    paid($this, '400', '2025-12-31');

    expect(views()['month']->all())->toBe([]);
});

it('shows the same total under service, client, manager and month', function () {
    paid($this, '500');

    $v = views();

    expect($v['client']->sum(fn ($r) => (float) $r['income']))->toBe(500.0)->and($v['manager']['No manager']['income'])->toBe('500.00')->and($v['month']->sum(fn ($r) => (float) $r['income']))->toBe(500.0);
});

it('takes an approved project expense off as a cost, and not a pending one', function () {
    paid($this, '1000');
    [, $employee] = staffMember(departmentId: $this->design);
    $category = insertRow('expense_categories', ['name' => 'Travel', 'is_active' => true], 'pgsql');
    foreach ([['approved', 300], ['pending', 999]] as [$status, $amount]) {
        insertRow('expenses', ['id' => (string) Str::ulid(), 'reference' => 'EXP-'.Str::random(5), 'employee_id' => $employee->id, 'employee_name' => 'x', 'expense_category_id' => $category, 'project_id' => $this->project->id, 'amount' => $amount, 'spent_on' => '2026-03-11', 'description' => 'x', 'status' => $status], 'pgsql');
    }

    expect(views()['month']['2026-03'])->toMatchArray(['income' => '1000.00', 'cost' => '300.00', 'profit' => '700.00']);
});

it('ignores a payment in another currency', function () {
    paid($this, '400');
    DB::table('invoices')->update(['currency' => 'USD']);

    expect(views()['month']->all())->toBe([]);
});

describe('by department', function () {
    it('has nowhere to put the money until it is shared, and says so', function () {
        paid($this, '1000');

        expect(views()['department']['Not split']['income'])->toBe('1000.00');
    });

    it('splits by the older department percentages', function () {
        paid($this, '1000');
        DB::table('revenue_splits')->insert([['project_id' => $this->project->id, 'department_id' => $this->design, 'percent' => 70], ['project_id' => $this->project->id, 'department_id' => $this->video, 'percent' => 30]]);

        $d = views()['department'];

        expect($d['Design']['income'])->toBe('700.00')->and($d['Video']['income'])->toBe('300.00')->and(isset($d['Not split']))->toBeFalse();
    });

    it('splits by sub-project shares, each going to its own department', function () {
        paid($this, '1000');
        app(RevenueAllocations::class)->save($this->project, [
            ['sub_project_id' => $this->built['sub'], 'mode' => 'percent', 'value' => 25],
            ['sub_project_id' => $this->second, 'mode' => 'amount', 'value' => 750],
        ], null, $this->boss);

        $d = views()['department'];

        expect($d['Design']['income'])->toBe('250.00')->and($d['Video']['income'])->toBe('750.00');
    });

    it('prefers the sub-project shares over the older percentages', function () {
        paid($this, '1000');
        DB::table('revenue_splits')->insert(['project_id' => $this->project->id, 'department_id' => $this->design, 'percent' => 100]);
        app(RevenueAllocations::class)->save($this->project, [['sub_project_id' => $this->second, 'mode' => 'percent', 'value' => 100]], null, $this->boss);

        $d = views()['department'];

        expect($d['Video']['income'])->toBe('1000.00')->and(isset($d['Design']))->toBeFalse();
    });

    it('uses the newest version of the shares', function () {
        paid($this, '1000');
        $service = app(RevenueAllocations::class);
        $service->save($this->project, [['sub_project_id' => $this->built['sub'], 'mode' => 'percent', 'value' => 100]], null, $this->boss);
        $service->save($this->project, [['sub_project_id' => $this->second, 'mode' => 'percent', 'value' => 100]], 'moved', $this->boss);

        expect(views()['department']['Video']['income'])->toBe('1000.00');
    });

    it('shares costs the same way as income', function () {
        paid($this, '1000');
        [, $employee] = staffMember(departmentId: $this->design);
        $category = insertRow('expense_categories', ['name' => 'Gear', 'is_active' => true], 'pgsql');
        insertRow('expenses', ['id' => (string) Str::ulid(), 'reference' => 'EXP-A', 'employee_id' => $employee->id, 'employee_name' => 'x', 'expense_category_id' => $category, 'project_id' => $this->project->id, 'amount' => 200, 'spent_on' => '2026-03-11', 'description' => 'x', 'status' => 'approved'], 'pgsql');
        app(RevenueAllocations::class)->save($this->project, [
            ['sub_project_id' => $this->built['sub'], 'mode' => 'percent', 'value' => 50],
            ['sub_project_id' => $this->second, 'mode' => 'percent', 'value' => 50],
        ], null, $this->boss);

        expect(views()['department']['Design'])->toMatchArray(['income' => '500.00', 'cost' => '100.00', 'profit' => '400.00']);
    });
});

it('is shown only to accounting staff', function () {
    $other = Admin::factory()->withPermissions(['blogs'])->create();

    $this->actingAs($other, 'admin')->get(route('admin.accounting.profit.index'))->assertForbidden();
});
