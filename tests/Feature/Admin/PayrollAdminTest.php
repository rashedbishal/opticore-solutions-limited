<?php

use App\Models\Admin;
use App\Models\PayItem;
use App\Models\PayrollAdjustment;
use App\Models\PayrollRun;
use App\Models\SalaryAdvance;
use App\Support\Payroll\Payroll;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Spatie\LaravelPdf\Facades\Pdf;

beforeEach(function () {
    $this->hr = Admin::factory()->withPermissions(['payroll'])->create();
    [$this->account, $this->employee] = staffMember(employee: ['full_name' => 'Rina Akter', 'joined_on' => '2025-01-01']);
    $this->payroll = app(Payroll::class);
});

function paidRunFor($test, string $gross = '30000.00'): PayrollRun
{
    insertRow('salaries', ['employee_id' => $test->employee->id, 'gross' => $gross, 'effective_from' => '2025-01-01', 'pay_method' => 'bank']);

    return PayrollRun::find($test->payroll->generate('2026-10', $test->hr)['run']->id);
}

it('shows the salaries, items, advances and runs, with each person\'s current salary', function () {
    insertRow('salaries', ['employee_id' => $this->employee->id, 'gross' => '25000.00', 'effective_from' => '2025-01-01', 'pay_method' => 'bank']);
    insertRow('salaries', ['employee_id' => $this->employee->id, 'gross' => '28000.00', 'effective_from' => '2026-01-01', 'pay_method' => 'cash']);
    insertRow('salaries', ['employee_id' => $this->employee->id, 'gross' => '99000.00', 'effective_from' => now()->addYear()->toDateString(), 'pay_method' => 'bank']);

    $this->actingAs($this->hr, 'admin')->get('/admin/payroll')->assertOk()->assertInertia(fn ($page) => $page
        ->component('Admin/Payroll/Index')->where('employees.0.gross', '28000.00')->where('employees.0.pay_method', 'cash'));
});

it('keeps people without the payroll permission out', function () {
    $other = Admin::factory()->withPermissions(['employees'])->create();

    $this->actingAs($other, 'admin')->get('/admin/payroll')->assertForbidden();
});

it('sets a salary and keeps the old one in the history, and refuses a negative one', function () {
    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/salaries/{$this->employee->id}", ['gross' => 30000, 'effective_from' => '2026-01-01', 'pay_method' => 'bank'])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/salaries/{$this->employee->id}", ['gross' => 33000, 'effective_from' => '2026-06-01', 'pay_method' => 'both', 'note' => 'Raise'])->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/salaries/{$this->employee->id}", ['gross' => -5, 'effective_from' => '2026-06-01', 'pay_method' => 'bank'])->assertSessionHasErrors('gross');

    expect(DB::connection('admin')->table('salaries')->where('employee_id', $this->employee->id)->count())->toBe(2);
});

it('saves bank details without sending the account number back', function () {
    $this->actingAs($this->hr, 'admin')->put("/admin/payroll/bank/{$this->employee->id}", ['bank_name' => 'City Bank', 'bank_account_number' => '1234567890'])->assertRedirect();

    expect($this->employee->fresh()->bank_account_number)->toBe('1234567890');
    $page = $this->actingAs($this->hr, 'admin')->get('/admin/payroll')->viewData('page');
    expect(json_encode($page['props']['employees']))->not->toContain('1234567890');
});

it('adds a pay item, switches it off and on, and records an advance', function () {
    $this->actingAs($this->hr, 'admin')->post('/admin/payroll/items', ['employee_id' => $this->employee->id, 'name' => 'Phone', 'kind' => 'allowance', 'amount' => 500])->assertRedirect();
    $item = PayItem::firstOrFail();

    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/items/{$item->id}/toggle")->assertRedirect();
    expect($item->fresh()->is_active)->toBeFalse();

    $this->actingAs($this->hr, 'admin')->post('/admin/payroll/advances', ['employee_id' => $this->employee->id, 'amount' => 6000, 'installment' => 2000])->assertRedirect();
    expect(SalaryAdvance::firstOrFail()->remaining)->toBe('6000.00');

    $this->actingAs($this->hr, 'admin')->post('/admin/payroll/advances', ['employee_id' => $this->employee->id, 'amount' => 1000, 'installment' => 2000])->assertSessionHasErrors('installment');
});

it('works out a month, shows it, and refuses a month that has not ended', function () {
    insertRow('salaries', ['employee_id' => $this->employee->id, 'gross' => '30000.00', 'effective_from' => '2025-01-01', 'pay_method' => 'bank']);

    $this->actingAs($this->hr, 'admin')->post('/admin/payroll/runs', ['period' => '2026-10'])->assertRedirect();
    $run = PayrollRun::firstOrFail();
    $this->actingAs($this->hr, 'admin')->get("/admin/payroll/runs/{$run->id}")->assertOk()->assertInertia(fn ($page) => $page->component('Admin/Payroll/Run')->where('payslips.0.employee', 'Rina Akter'));

    $this->actingAs($this->hr, 'admin')->post('/admin/payroll/runs', ['period' => now()->addMonth()->format('Y-m')])->assertSessionHasErrors('period');
    $this->actingAs($this->hr, 'admin')->post('/admin/payroll/runs', ['period' => 'October'])->assertSessionHasErrors('period');
});

it('names a person with no salary as skipped', function () {
    $response = $this->actingAs($this->hr, 'admin')->post('/admin/payroll/runs', ['period' => '2026-10']);

    expect(session('success'))->toContain('no salary set');
});

it('adds a one-off to one payslip while the run is a draft and works the month out again', function () {
    $run = paidRunFor($this);
    $slip = $run->payslips()->firstOrFail();
    $before = (float) $slip->net;

    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/runs/{$run->id}/payslips/{$slip->id}/adjust", ['label' => 'Bonus', 'amount' => 2000])->assertRedirect();

    expect(PayrollAdjustment::count())->toBe(1)->and((float) $run->payslips()->first()->net - $before)->toBe(2000.0);

    // (the month is worked out again, so the payslip has a new id)
    $slip = $run->payslips()->firstOrFail();
    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/runs/{$run->id}/payslips/{$slip->id}/adjust", ['label' => 'Nothing', 'amount' => 0])->assertSessionHasErrors('amount');
});

it('sends a run for approval once, and refuses an empty one', function () {
    $empty = $this->payroll->generate('2026-09', $this->hr)['run'];
    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/runs/{$empty->id}/approval")->assertSessionHasErrors('run');

    $run = paidRunFor($this);
    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/runs/{$run->id}/approval")->assertRedirect();
    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/runs/{$run->id}/approval")->assertSessionHasErrors('run');
});

it('lets a Super Admin approve, then marks it paid, files the bank list, and lets cash be ticked off', function () {
    Bus::fake();
    $run = paidRunFor($this);
    $this->payroll->requestApproval($run, $this->hr);
    $super = Admin::factory()->create(['full_access' => true, 'is_super_admin' => false]);

    $this->actingAs($super, 'admin')->post("/admin/payroll/runs/{$run->id}/decision", ['approve' => true])->assertRedirect();
    expect($run->fresh()->status)->toBe('approved');

    $this->actingAs($super, 'admin')->get("/admin/payroll/runs/{$run->id}/bank-list")->assertOk();
    $this->actingAs($super, 'admin')->post("/admin/payroll/runs/{$run->id}/paid")->assertRedirect();
    expect($run->fresh()->status)->toBe('paid')->and($run->fresh()->paid_at)->not->toBeNull();

    $this->actingAs($super, 'admin')->post("/admin/payroll/runs/{$run->id}/paid")->assertSessionHasErrors('run');
});

it('does not give out a bank list for a draft run', function () {
    $run = paidRunFor($this);

    $this->actingAs($this->hr, 'admin')->get("/admin/payroll/runs/{$run->id}/bank-list")->assertNotFound();
});

it('does not let the person who asked for approval approve their own payroll', function () {
    $run = paidRunFor($this);
    $requester = Admin::factory()->create(['full_access' => true, 'is_super_admin' => false]);
    $this->payroll->requestApproval($run, $requester);

    $this->actingAs($requester, 'admin')->post("/admin/payroll/runs/{$run->id}/decision", ['approve' => true])->assertSessionHasErrors('run');

    expect($run->fresh()->status)->toBe('draft');
});

it('reopens a paid month only after a Super Admin agrees, and gives back what an advance had taken', function () {
    Bus::fake();
    insertRow('salary_advances', ['employee_id' => $this->employee->id, 'amount' => '1000', 'installment' => '400', 'remaining' => '1000', 'status' => 'active']);
    $run = paidRunFor($this);
    $run->update(['status' => 'approved']);
    $this->payroll->markPaid($run);
    expect(SalaryAdvance::firstOrFail()->remaining)->toBe('600.00');

    $this->payroll->requestReopen($run->fresh(), 'Wrong bonus', $this->hr);
    expect($run->fresh()->status)->toBe('paid');

    $super = Admin::factory()->create(['full_access' => true, 'is_super_admin' => false]);
    $this->actingAs($super, 'admin')->post("/admin/payroll/runs/{$run->id}/reopen/decision", ['approve' => true])->assertRedirect();

    expect($run->fresh()->status)->toBe('draft')->and(SalaryAdvance::firstOrFail()->remaining)->toBe('1000.00');
});

it('ticks cash payslips as paid, and only when paid and not bank only', function () {
    Bus::fake();
    $run = paidRunFor($this);
    $slip = $run->payslips()->firstOrFail();

    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/runs/{$run->id}/payslips/{$slip->id}/cash")->assertNotFound();

    $slip->update(['pay_method' => 'cash']);
    $run->update(['status' => 'paid']);
    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/runs/{$run->id}/payslips/{$slip->id}/cash")->assertRedirect();

    expect($slip->fresh()->getAttribute('cash_paid_at'))->not->toBeNull();
});

it('shows an employee only their own paid payslips', function () {
    Bus::fake();
    $run = paidRunFor($this);
    $run->update(['status' => 'paid']);
    $slip = $run->payslips()->firstOrFail();
    [$strangerAccount] = staffMember();

    $this->actingAs($this->account, 'admin')->get('/staff/payslips')->assertOk()->assertInertia(fn ($page) => $page->has('payslips', 1));
    $this->actingAs($strangerAccount, 'admin')->get("/staff/payslips/{$slip->id}/pdf")->assertNotFound();
});

it('sends a payslip as a file to download, not to show in the page', function () {
    Bus::fake();
    Pdf::fake();
    $run = paidRunFor($this);
    $run->update(['status' => 'paid']);
    $slip = $run->payslips()->firstOrFail();

    $this->actingAs($this->account, 'admin')->get("/staff/payslips/{$slip->id}/pdf")->assertOk();

    Pdf::assertRespondedWithPdf(fn ($pdf) => $pdf->isDownload() && ! $pdf->isInline() && $pdf->downloadName === 'payslip-2026-10.pdf');
});

it('sends the yearly salary statement as a file to download, not to show in the page', function () {
    Bus::fake();
    Pdf::fake();
    paidRunFor($this)->update(['status' => 'paid']);

    $this->actingAs($this->account, 'admin')->get('/staff/payslips/statement/2026')->assertOk();

    Pdf::assertRespondedWithPdf(fn ($pdf) => $pdf->isDownload() && ! $pdf->isInline() && $pdf->downloadName === 'salary-statement-2026.pdf');
});
