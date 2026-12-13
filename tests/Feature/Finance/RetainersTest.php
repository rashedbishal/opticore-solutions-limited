<?php

use App\Models\Admin;
use App\Models\Invoice;
use App\Models\ProjectTemplate;
use App\Models\Retainer;
use App\Models\ServiceOrder;
use App\Models\StaffNotice;
use App\Models\SubProject;
use App\Support\Invoicing\Retainers;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    $this->retainers = app(Retainers::class);
    $this->built = projectWithTask();
    $this->order = ServiceOrder::withoutGlobalScopes()->findOrFail($this->built['order']);
});

function retainer($test, array $attrs = []): Retainer
{
    return Retainer::create($attrs + ['service_order_id' => $test->order->id, 'company_id' => $test->order->company_id, 'label' => 'Monthly social media', 'amount' => '15000', 'vat_amount' => '2250', 'starts_on' => '2026-01-01']);
}

function drafts($test): int
{
    return Invoice::withoutGlobalScopes()->where('service_order_id', $test->order->id)->where('status', 'draft')->count();
}

it('makes one draft invoice for the month, for staff to review', function () {
    retainer($this);

    expect($this->retainers->run('2026-11'))->toBe(1);

    $invoice = Invoice::withoutGlobalScopes()->where('service_order_id', $this->order->id)->firstOrFail();

    expect($invoice->status)->toBe('draft')->and($invoice->label)->toBe('Monthly social media 2026-11')->and($invoice->amount)->toBe('15000.00')->and($invoice->vat_amount)->toBe('2250.00');
});

it('bills a month only once, however often it runs', function () {
    retainer($this);

    $this->retainers->run('2026-11');

    expect($this->retainers->run('2026-11'))->toBe(0)->and(drafts($this))->toBe(1);
});

it('bills the next month the next time', function () {
    retainer($this);

    $this->retainers->run('2026-11');
    $this->retainers->run('2026-12');

    expect(drafts($this))->toBe(2)->and(Retainer::query()->value('last_period'))->toBe('2026-12');
});

it('does not bill before it starts or after it ends', function () {
    retainer($this, ['starts_on' => '2026-12-01', 'ends_on' => '2027-02-28']);

    expect($this->retainers->run('2026-11'))->toBe(0)
        ->and($this->retainers->run('2027-03'))->toBe(0)
        ->and($this->retainers->run('2027-02'))->toBe(1);
});

it('ignores a retainer that is switched off', function () {
    retainer($this, ['is_active' => false]);

    expect($this->retainers->run('2026-11'))->toBe(0);
});

it('switches itself off for a cancelled order and bills nothing', function () {
    $retainer = retainer($this);
    $this->order->update(['cancelled_at' => now()]);

    expect($this->retainers->run('2026-11'))->toBe(0)->and($retainer->refresh()->is_active)->toBeFalse()->and(drafts($this))->toBe(0);
});

it('numbers each invoice after the order\'s earlier ones', function () {
    retainer($this);

    $this->retainers->run('2026-11');
    $this->retainers->run('2026-12');

    expect(Invoice::withoutGlobalScopes()->where('service_order_id', $this->order->id)->orderBy('position')->pluck('position')->all())->toBe([1, 2]);
});

it('starts a monthly work cycle from the template when the retainer has one', function () {
    $department = insertRow('departments');
    $template = ProjectTemplate::create(['name' => 'Monthly posts', 'department_id' => $department, 'is_active' => true]);
    $template->tasks()->create(['position' => 1, 'title' => 'Plan posts', 'estimated_hours' => 2]);
    retainer($this, ['project_template_id' => $template->id]);

    $this->retainers->run('2026-11');

    expect(SubProject::query()->where('project_id', $this->built['project']->id)->where('name', 'Monthly posts')->count())->toBe(1);
});

it('tells staff with invoice access that a draft is ready', function () {
    $accounts = Admin::factory()->withPermissions(['invoices'])->create();
    retainer($this);

    $this->retainers->run('2026-11');

    expect(StaffNotice::query()->where('admin_id', $accounts->getKey())->where('title', 'like', 'Retainer invoice%')->count())->toBe(1);
});
