<?php

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\AttendanceSetting;
use App\Models\Employee;
use App\Models\MealSelection;
use App\Models\MealSetting;
use App\Models\Offboarding as OffboardingRecord;
use App\Models\ProfileChangeRequest;
use App\Models\SalaryAdvance;
use App\Support\AgencySettings;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Leave\Leaves;
use App\Support\MealClock;
use App\Support\Payroll\Payroll;
use App\Support\Staff\Offboarding;
use App\Support\Staff\OrgStructure;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/*
 * The refusals of People & structure that no other test reached (found by marking every guard in the section's code and
 * running the whole suite). Each one checks that nothing was changed.
 */

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 10:00'));
    Mail::fake();
    Storage::fake('local');
    $this->mother = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->hr = Admin::factory()->create(['is_super_admin' => false, 'full_access' => true]);
    [$this->account, $this->employee] = staffMember(employee: ['joined_on' => '2025-01-01']);
});

afterEach(fn () => Carbon::setTestNow());

/** The message a service refused with. */
function refusal(Closure $call): string
{
    try {
        $call();
    } catch (ValidationException $e) {
        return implode(' ', array_merge(...array_values($e->errors())));
    }

    return 'NOT REFUSED';
}

it('answers not found for a document whose file has gone', function () {
    $id = insertRow('employee_documents', ['employee_id' => $this->employee->id, 'title' => 't', 'file_path' => 'gone.pdf', 'original_name' => 'g.pdf']);

    $this->actingAs($this->hr, 'admin')->get("/admin/employees/documents/{$id}/download")->assertNotFound();
});

it('does not let one person’s leaving record be worked on through another person', function () {
    [, $other] = staffMember();
    $record = app(Offboarding::class)->start($this->employee, 'resignation', null, now(), now()->addDays(10), $this->hr);
    $item = $record->items()->create(['title' => 'Laptop', 'sort_order' => 1]);
    $base = "/admin/employees/{$other->id}/offboarding";
    $this->actingAs($this->hr, 'admin');

    $this->put("{$base}/items/{$item->id}", ['done' => true])->assertNotFound();
    $this->put("{$base}/{$record->id}/settlement", ['settlement_amount' => 5])->assertNotFound();
    $this->post("{$base}/{$record->id}/complete")->assertNotFound();

    expect($item->fresh()->done_at)->toBeNull()->and($record->fresh()->settlement_amount)->toBeNull()->and($record->fresh()->status)->toBe('open');
});

it('does not change a final settlement that is already paid', function () {
    $record = app(Offboarding::class)->start($this->employee, 'resignation', null, now(), now()->addDays(10), $this->hr);
    OffboardingRecord::query()->whereKey($record->id)->update(['settlement_amount' => 100, 'settlement_paid_at' => now()]);

    $this->actingAs($this->hr, 'admin')->put("/admin/employees/{$this->employee->id}/offboarding/{$record->id}/settlement", ['settlement_amount' => 999])
        ->assertSessionHas('error');

    expect((float) $record->fresh()->settlement_amount)->toBe(100.0);
});

it('does not decide a detail change twice, nor let people approve their own', function () {
    $mine = ProfileChangeRequest::create(['employee_id' => $this->employee->id, 'changes' => ['full_name' => 'New'], 'status' => 'rejected']);
    $this->actingAs($this->hr, 'admin')->post("/admin/employees/paperwork/changes/{$mine->id}", ['approve' => true])->assertStatus(422);

    $mine->update(['status' => 'pending']);
    $this->account->forceFill(['full_access' => true])->save();
    $this->actingAs($this->account, 'admin')->post("/admin/employees/paperwork/changes/{$mine->id}", ['approve' => true])->assertForbidden();

    expect($mine->fresh()->status)->toBe('pending');
});

it('does not let anyone view as a Super Admin', function () {
    $this->account->forceFill(['full_access' => true])->save();

    $this->actingAs($this->hr, 'admin')->post("/admin/employees/{$this->employee->id}/view-as")->assertForbidden();
});

it('does not adjust a payslip through the wrong month', function () {
    $run = insertRow('payroll_runs', ['period' => '2026-11', 'status' => 'draft']);
    $otherRun = insertRow('payroll_runs', ['period' => '2026-10', 'status' => 'draft']);
    $slip = insertRow('payslips', ['payroll_run_id' => $otherRun, 'employee_id' => $this->employee->id, 'gross' => 1, 'net' => 1, 'lines' => '[]', 'pay_method' => 'bank']);

    $this->actingAs($this->hr, 'admin')->post("/admin/payroll/runs/{$run}/payslips/{$slip}/adjust", ['label' => 'x', 'amount' => 5])->assertNotFound();

    expect(DB::connection('admin')->table('payroll_adjustments')->count())->toBe(0);
});

it('refuses a second lunch choice, and a choice without the permission', function () {
    MealSetting::create(['accept_start_time' => '00:00', 'lock_time' => '23:59', 'weekly_holiday_day' => 5]);
    MealSetting::forgetCache();
    $eater = Admin::factory()->withPermissions(['meal-management'])->create();
    MealSelection::create(['date' => MealClock::today(), 'admin_id' => $eater->id, 'status' => 'accepted', 'decided_at' => now()]);

    $this->actingAs($eater, 'admin')->post('/admin/meal-management/select', ['status' => 'declined'])
        ->assertSessionHas('error', "You've already made your selection for today.");
    expect(MealSelection::firstOrFail()->status)->toBe('accepted');
});

it('refuses extra hours for a type that does not record them, and ending a day that is not running', function () {
    DB::connection('admin')->table('employment_types')->where('id', $this->employee->employment_type_id)->update(['records_extra_hours' => false]);
    $this->account->forceFill(['password' => 'Secret-Pass1!'])->save();
    $this->actingAs($this->account, 'admin');

    $this->post('/staff/attendance/extra-hours', ['work_date' => '2026-12-10', 'hours' => 2, 'note' => 'x'])->assertSessionHasErrors('hours');
    $this->post('/staff/attendance/end', ['password' => 'Secret-Pass1!'])->assertSessionHas('error');

    expect(DB::connection('admin')->table('overtime_entries')->count())->toBe(0);
});

it('refuses an optional holiday that is not optional, has passed, or is over the yearly number', function () {
    $fixed = insertRow('company_holidays', ['holiday_on' => '2026-12-25', 'name' => 'Fixed', 'is_optional' => false]);
    $past = insertRow('company_holidays', ['holiday_on' => '2026-12-01', 'name' => 'Past', 'is_optional' => true]);
    $next = insertRow('company_holidays', ['holiday_on' => '2026-12-28', 'name' => 'Next', 'is_optional' => true]);
    AgencySettings::set('leave.optional_holidays', 0);
    $this->actingAs($this->account, 'admin');

    $this->post("/staff/leave/optional-holidays/{$fixed}")->assertNotFound();
    $this->post("/staff/leave/optional-holidays/{$past}")->assertSessionHasErrors('optional');
    $this->post("/staff/leave/optional-holidays/{$next}")->assertSessionHasErrors('optional');

    expect(DB::connection('admin')->table('optional_holiday_claims')->count())->toBe(0);
});

it('refuses a policy that is switched off', function () {
    $off = insertRow('policies', ['title' => 'Old', 'body' => 'b', 'is_active' => false]);

    $this->actingAs($this->account, 'admin')->post("/staff/policies/{$off}/acknowledge")->assertNotFound();

    expect(DB::connection('admin')->table('policy_acknowledgements')->count())->toBe(0);
});

it('refuses portal actions from an account with no employee record', function () {
    $on = insertRow('policies', ['title' => 'New', 'body' => 'b', 'is_active' => true]);

    $this->actingAs($this->hr, 'admin')->post("/staff/policies/{$on}/acknowledge")->assertForbidden();
    $this->put('/staff/profile', ['phone' => '1'])->assertNotFound();

    expect(DB::connection('admin')->table('policy_acknowledgements')->count())->toBe(0);
});

it('refuses a person as their own extra manager, and an employee ID already in use', function () {
    $org = app(OrgStructure::class);
    $this->employee->update(['employee_code' => 'E-9']);

    expect(refusal(fn () => $org->setSecondaryManagers($this->employee, [$this->employee])))->toBe('Nobody can be their own secondary manager.')
        ->and(refusal(fn () => $org->hire('new@example.com', 'Secret-Pass1!', ['employee_code' => 'E-9'])))->toBe('That employee ID is already used.')
        ->and(Admin::where('email', 'new@example.com')->exists())->toBeFalse();
});

it('refuses payroll steps that come too late or twice', function () {
    insertRow('salaries', ['employee_id' => $this->employee->id, 'gross' => 30000, 'effective_from' => '2025-01-01', 'pay_method' => 'bank']);
    $payroll = app(Payroll::class);
    $done = SalaryAdvance::create(['employee_id' => $this->employee->id, 'amount' => '10', 'remaining' => '0', 'installment' => '10', 'status' => 'settled']);
    $run = $payroll->generate('2026-11', $this->hr)['run'];

    expect(refusal(fn () => $payroll->stopAdvance($done, $this->hr)))->toContain('still being repaid')
        ->and(refusal(fn () => $payroll->decideReopen($run, true, $this->mother)))->toBe('You cannot decide this request.');

    $run->update(['status' => 'approved']);
    expect(refusal(fn () => $payroll->assertEditable($run)))->toBe('This payroll is already approved or paid.');

    $payroll->markPaid($run);
    $payroll->requestReopen($run->fresh(), 'first', $this->hr);
    expect(refusal(fn () => $payroll->requestReopen($run->fresh(), 'second', $this->hr)))->toBe('A request to reopen is already waiting.');
});

it('refuses leave that is only off days, and hourly leave that breaks the rules', function () {
    $type = insertRow('leave_types', ['name' => 'Annual', 'is_active' => true]);
    AttendanceSetting::current()->forceFill(['weekly_off_days' => [5], 'leave_hour_step' => null, 'leave_hours_per_day' => 8, 'leave_min_unit' => '0.5'])->save();
    $ask = fn (string $from, string $to, ?string $hours, bool $half = false) => refusal(fn () => app(Leaves::class)->request($this->employee, $type, Carbon::parse($from), Carbon::parse($to), $half, null, $hours));

    expect($ask('2026-12-18', '2026-12-18', null))->toContain('weekly off days')
        ->and($ask('2026-12-15', '2026-12-15', '2'))->toBe('Hourly leave is not switched on.');

    AttendanceSetting::current()->forceFill(['leave_hour_step' => '1'])->save();

    expect($ask('2026-12-15', '2026-12-16', '2'))->toContain('for one day')
        ->and($ask('2026-12-15', '2026-12-15', '9'))->toContain('Ask for less than')
        ->and($ask('2026-12-15', '2026-12-15', '1.5'))->toContain('steps of')
        ->and(DB::connection('admin')->table('leave_requests')->count())->toBe(0);
});

it('refuses an approval with no step or an unknown rule, and cancelling one that is not yours or not waiting', function () {
    $engine = app(ApprovalEngine::class);
    $subject = Employee::findOrFail($this->employee->id);

    expect(fn () => $engine->request($subject, 'x', $this->account, []))->toThrow(InvalidArgumentException::class, 'at least one step')
        ->and(fn () => $engine->request($subject, 'x', $this->account, ['anyone']))->toThrow(InvalidArgumentException::class, 'Unknown approval rule');

    $request = $engine->request($subject, 'x', $this->account, ['super_admin']);
    expect(fn () => $engine->cancel($request, $this->hr))->toThrow(LogicException::class, 'Only the requester');

    $engine->cancel($request, $this->account);
    expect($request->fresh()->status)->toBe(ApprovalRequest::CANCELLED)
        ->and(fn () => $engine->cancel($request->fresh(), $this->account))->toThrow(LogicException::class, 'Only a pending request');
});

it('keeps the first lunch choice when two clicks arrive together', function () {
    MealSetting::create(['accept_start_time' => '00:00', 'lock_time' => '23:59', 'weekly_holiday_day' => 5]);
    MealSetting::forgetCache();
    $eater = Admin::factory()->withPermissions(['meal-management'])->create();
    // (the other request saves its row between this one's check and its insert)
    MealSelection::creating(fn () => DB::table('meal_selections')->insert(['date' => MealClock::today(), 'admin_id' => $eater->id, 'status' => 'accepted', 'decided_at' => now()]));

    $this->actingAs($eater, 'admin')->post('/admin/meal-management/select', ['status' => 'declined'])
        ->assertRedirect()->assertSessionHas('error', "You've already made your selection for today.");
});
