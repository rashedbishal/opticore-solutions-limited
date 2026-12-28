<?php

use App\Models\Admin;
use App\Models\Employee;
use App\Models\MealCancellation;
use App\Models\MealSelection;
use App\Models\PayrollRun;
use App\Models\SalaryAdvance;
use App\Support\Payroll\Payroll;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 10:00'));
    Mail::fake();
});

afterEach(fn () => Carbon::setTestNow());

/** @return array{Admin, Employee, SalaryAdvance} */
function advanceFixture(string $amount = '1000', string $installment = '1000'): array
{
    $boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    [, $employee] = staffMember(employee: ['joined_on' => '2025-01-01']);
    insertRow('salaries', ['employee_id' => $employee->id, 'gross' => 30000, 'effective_from' => '2025-01-01', 'pay_method' => 'bank']);
    // (present every day, so there is pay to take the instalment from)
    foreach (['2026-10', '2026-11'] as $month) {
        foreach (range(1, Carbon::parse("{$month}-01")->daysInMonth) as $day) {
            $date = sprintf('%s-%02d', $month, $day);
            insertRow('attendance_records', ['employee_id' => $employee->id, 'work_date' => $date, 'started_at' => "{$date} 03:00:00", 'start_source' => 'web', 'is_off_day' => false]);
        }
    }
    $advance = SalaryAdvance::create(['employee_id' => $employee->id, 'amount' => $amount, 'remaining' => $amount, 'installment' => $installment, 'status' => 'active']);

    return [$boss, $employee, $advance];
}

function takenIn(PayrollRun $run): float
{
    return $run->payslips()->get()->flatMap(fn ($slip) => $slip->lines)->filter(fn ($line) => isset($line['advance_id']))->sum(fn ($line) => -(float) $line['amount']);
}

it('never takes more from an advance than is left across two unpaid months', function () {
    [$boss, , $advance] = advanceFixture('1500', '1000');
    $payroll = app(Payroll::class);
    $october = $payroll->generate('2026-10', $boss)['run'];
    $november = $payroll->generate('2026-11', $boss)['run'];

    expect(takenIn($october))->toBe(1000.0)->and(takenIn($november))->toBe(500.0);

    // working the older month out again leaves the newer month's share alone
    expect(takenIn($payroll->generate('2026-10', $boss)['run']))->toBe(1000.0);
});

it('stops an advance and works the draft payrolls out again without it', function () {
    [$boss, , $advance] = advanceFixture();
    $run = app(Payroll::class)->generate('2026-11', $boss)['run'];

    $this->actingAs($boss, 'admin')->withSession(['auth.password_confirmed_at' => time()])
        ->post("/admin/payroll/advances/{$advance->id}/stop")->assertRedirect()->assertSessionHasNoErrors();

    expect($advance->fresh()->status)->toBe('stopped')->and(takenIn($run->fresh()))->toBe(0.0);
});

it('will not stop an advance that a payroll waiting for payment already includes', function () {
    [$boss, , $advance] = advanceFixture();
    $run = app(Payroll::class)->generate('2026-11', $boss)['run'];
    $run->update(['status' => 'approved']);

    expect(fn () => app(Payroll::class)->stopAdvance($advance, $boss))->toThrow(ValidationException::class);
    expect($advance->fresh()->status)->toBe('active');
});

it('keeps what a paid month already took when the advance is stopped and that month is reopened', function () {
    [$boss, , $advance] = advanceFixture('3000', '1000');
    $payroll = app(Payroll::class);
    $run = $payroll->generate('2026-11', $boss)['run'];
    $run->update(['status' => 'approved']);
    $payroll->markPaid($run);
    $payroll->stopAdvance($advance, $boss);
    $payroll->requestReopen($run->fresh(), 'fix', $boss);
    $payroll->decideReopen($run->fresh(), true, $boss);

    $again = $payroll->generate('2026-11', $boss)['run'];
    expect(takenIn($again))->toBe(1000.0);

    $again->update(['status' => 'approved']);
    $payroll->markPaid($again);
    expect($advance->fresh()->only(['status', 'remaining']))->toBe(['status' => 'stopped', 'remaining' => '2000.00']);
});

it('lets only a Super Admin switch a suspended Super Admin back on', function () {
    [$hr] = staffMember(['module_permissions' => ['employees', 'employees.accounts']]);
    [$account, $employee] = staffMember(['full_access' => true]);
    $account->forceFill(['disabled_at' => now(), 'suspension_reason' => 'Under review'])->save();

    $this->actingAs($hr, 'admin')->post('/admin/employees/reinstate', ['ids' => [$employee->id]])->assertRedirect();

    expect($account->fresh()->disabled_at)->not->toBeNull();
});

it('saves nothing of an employee edit when the manager is refused', function () {
    [$hr] = staffMember(['module_permissions' => ['employees']]);
    [, $employee] = staffMember(employee: ['full_name' => 'Before', 'employee_code' => 'E-1', 'joined_on' => '2025-01-01']);

    $this->actingAs($hr, 'admin')->put("/admin/employees/{$employee->id}", [
        'employee_code' => 'E-1', 'full_name' => 'After', 'joined_on' => '2025-01-01', 'department_id' => $employee->department_id,
        'designation_id' => $employee->designation_id, 'employment_type_id' => $employee->employment_type_id, 'reports_to_employee_id' => $employee->id,
    ])->assertSessionHasErrors('reports_to');

    expect($employee->fresh()->full_name)->toBe('Before')->and($employee->account->fresh()->name)->not->toBe('After');
});

it('shows a waiting leave request however many newer ones there are', function () {
    $boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    [, $employee] = staffMember();
    $type = insertRow('leave_types', ['name' => 'Annual', 'is_active' => true]);
    $row = ['employee_id' => $employee->id, 'leave_type_id' => $type, 'from_date' => '2026-11-09', 'to_date' => '2026-11-09', 'days' => '1'];
    $old = insertRow('leave_requests', $row + ['status' => 'pending', 'created_at' => now()->subYear()]);

    foreach (range(1, 55) as $i) {
        insertRow('leave_requests', $row + ['status' => 'approved', 'created_at' => now()]);
    }

    $page = $this->actingAs($boss, 'admin')->get('/admin/attendance/leave')->viewData('page')['props'];

    expect(collect($page['requests'])->pluck('id'))->toContain($old)->toHaveCount(51);
});

it('keeps lunch choices of a cancelled day out of the report and brings them back afterwards', function () {
    $mother = Admin::factory()->create(['is_super_admin' => true]);
    MealSelection::create(['date' => '2026-12-01', 'admin_id' => $mother->id, 'status' => 'accepted', 'decided_at' => now()]);
    $this->actingAs($mother, 'admin');

    $this->post('/admin/meal-management/cancellations', ['date' => '2026-12-01', 'note' => 'Wrong date'])->assertRedirect();
    expect(MealSelection::count())->toBe(1);
    $this->getJson('/admin/meal-management/report/export?month=2026-12')->assertStatus(422);

    $this->delete('/admin/meal-management/cancellations/'.MealCancellation::firstOrFail()->id)->assertRedirect();
    $this->get('/admin/meal-management/report/export?month=2026-12')->assertOk();
});
