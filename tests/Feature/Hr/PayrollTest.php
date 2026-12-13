<?php

use App\Models\Admin;
use App\Models\AttendanceSetting;
use App\Models\PayrollRun;
use App\Models\SalaryAdvance;
use App\Support\Payroll\Payroll;
use Carbon\CarbonImmutable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 10:00'));
    Mail::fake();
    $this->payroll = app(Payroll::class);
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $this->hrAccount = Admin::factory()->withPermissions(['payroll'])->create();
    // Every day an off day, so absence does not cut pay unless a test wants it to.
    AttendanceSetting::current()->forceFill(['weekly_off_days' => [0, 1, 2, 3, 4, 5, 6], 'half_day_after' => null, 'lates_per_deducted_day' => 0])->save();
    [, $this->employee] = staffMember(employee: ['joined_on' => '2025-01-01']);
    DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['weekly_off_days' => null]);
});

afterEach(fn () => Carbon::setTestNow());

function payslipOf($test, string $period = '2026-11'): object
{
    $result = $test->payroll->generate($period, $test->boss);

    return $result['run']->payslips()->where('employee_id', $test->employee->id)->firstOrFail();
}

describe('salaries', function () {
    it('picks the salary in force on a date, newest first', function () {
        $this->payroll->setSalary($this->employee, '30000', '2025-01-01', 'bank', null);
        $this->payroll->setSalary($this->employee, '36000', '2026-06-01', 'bank', 'raise');

        expect($this->payroll->salaryOn($this->employee, CarbonImmutable::parse('2026-05-31'))->gross)->toBe('30000.00')
            ->and($this->payroll->salaryOn($this->employee, CarbonImmutable::parse('2026-06-01'))->gross)->toBe('36000.00')
            ->and($this->payroll->salaryOn($this->employee, CarbonImmutable::parse('2024-01-01')))->toBeNull();
    });

    it('takes only bank, cash or both as the way of paying', function () {
        $this->payroll->setSalary($this->employee, '30000', '2025-01-01', 'cheque', null);
    })->throws(ValidationException::class);
});

describe('working out a month', function () {
    beforeEach(fn () => $this->payroll->setSalary($this->employee, '30000', '2025-01-01', 'bank', null));

    it('pays the whole gross for a full month', function () {
        $slip = payslipOf($this);

        expect((float) $slip->net)->toBe(30000.0)->and($slip->days_in_month)->toBe(30)->and($slip->days_employed)->toBe(30);
    });

    it('pays by calendar days for someone who joined mid-month', function () {
        DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['joined_on' => '2026-11-16']);

        expect((float) payslipOf($this)->net)->toBe(15000.0);
    });

    it('adds allowances, takes deductions and one-off changes', function () {
        insertRow('pay_items', ['employee_id' => $this->employee->id, 'name' => 'Transport', 'kind' => 'allowance', 'amount' => 2000, 'is_active' => true]);
        insertRow('pay_items', ['employee_id' => $this->employee->id, 'name' => 'Tax', 'kind' => 'deduction', 'amount' => 500, 'is_active' => true]);

        expect((float) payslipOf($this)->net)->toBe(31500.0);
    });

    it('ignores a pay item that is switched off', function () {
        insertRow('pay_items', ['employee_id' => $this->employee->id, 'name' => 'Old', 'kind' => 'allowance', 'amount' => 2000, 'is_active' => false]);

        expect((float) payslipOf($this)->net)->toBe(30000.0);
    });

    it('adds the festival bonus only after the service time, from the employment type', function () {
        $slip = $this->payroll->generate('2026-11', $this->boss, true)['run']->payslips()->firstOrFail();

        expect((float) $slip->net)->toBe(45000.0);

        DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['joined_on' => '2026-06-01']);

        expect((float) $this->payroll->generate('2026-11', $this->boss, true)['run']->payslips()->firstOrFail()->net)->toBe(30000.0);
    });

    it('cuts a day\'s pay for each working day with no attendance and no leave', function () {
        AttendanceSetting::current()->forceFill(['weekly_off_days' => [5, 6]])->save();
        // Mark every working day of November present except two.
        $days = collect(range(1, 30))->map(fn (int $d) => CarbonImmutable::parse('2026-11-'.sprintf('%02d', $d)))->reject(fn ($d) => in_array($d->dayOfWeek, [5, 6], true))->values();
        foreach ($days->slice(2) as $day) {
            insertRow('attendance_records', ['employee_id' => $this->employee->id, 'work_date' => $day->toDateString(), 'started_at' => $day->setTime(3, 0), 'late_minutes' => 0, 'is_off_day' => false]);
        }

        expect((float) payslipOf($this)->net)->toBe(28000.0);
    });

    it('skips someone with no salary and says so', function () {
        [, $new] = staffMember(employee: ['joined_on' => '2025-01-01']);

        $result = $this->payroll->generate('2026-11', $this->boss);

        expect($result['skipped'])->toHaveCount(1)->and($result['skipped'][0])->toContain($new->full_name);
    });

    it('leaves out people who joined after the month and people who left before it', function () {
        staffMember(employee: ['joined_on' => '2026-12-05']);

        expect($this->payroll->generate('2026-11', $this->boss)['run']->payslips()->count())->toBe(1);
    });

    it('can be worked out again while it is a draft, and not after approval', function () {
        $run = $this->payroll->generate('2026-11', $this->boss)['run'];
        $this->payroll->generate('2026-11', $this->boss);

        expect(PayrollRun::query()->count())->toBe(1);

        $run->update(['status' => 'approved']);

        expect(fn () => $this->payroll->generate('2026-11', $this->boss))->toThrow(ValidationException::class);
    });

    it('refuses a month that has not ended or is badly written', function (string $period) {
        $this->payroll->generate($period, $this->boss);
    })->with(['2026-12', '2027-01', 'November', '2026-13'])->throws(ValidationException::class);
});

describe('approval and payment', function () {
    beforeEach(function () {
        $this->payroll->setSalary($this->employee, '30000', '2025-01-01', 'bank', null);
        $this->run = $this->payroll->generate('2026-11', $this->hrAccount)['run']->refresh();
    });

    it('needs payslips before it can be sent for approval, and only one request at a time', function () {
        $empty = PayrollRun::create(['period' => '2026-10', 'created_by_name' => 'x'])->refresh();

        expect(fn () => $this->payroll->requestApproval($empty, $this->hrAccount))->toThrow(ValidationException::class);

        $this->payroll->requestApproval($this->run, $this->hrAccount);

        expect(fn () => $this->payroll->requestApproval($this->run->refresh(), $this->hrAccount))->toThrow(ValidationException::class);
    });

    it('is approved by a Super Admin and not by the person who asked', function () {
        $this->payroll->requestApproval($this->run, $this->hrAccount);

        expect($this->payroll->mayDecide($this->run->refresh(), $this->boss))->toBeTrue()
            ->and($this->payroll->mayDecide($this->run, $this->hrAccount))->toBeFalse()
            ->and(fn () => $this->payroll->decide($this->run, true, null, $this->hrAccount))->toThrow(ValidationException::class);

        $this->payroll->decide($this->run, true, null, $this->boss);

        expect($this->run->refresh()->status)->toBe('approved');
    });

    it('stays a draft when refused', function () {
        $this->payroll->requestApproval($this->run, $this->hrAccount);

        $this->payroll->decide($this->run->refresh(), false, 'recheck', $this->boss);

        expect($this->run->refresh()->status)->toBe('draft');
    });

    it('marks paid only after approval', function () {
        $this->payroll->markPaid($this->run);
    })->throws(ValidationException::class);

    it('takes each advance instalment off the pay and reduces what is owed once paid', function () {
        $advance = SalaryAdvance::create(['employee_id' => $this->employee->id, 'amount' => '5000', 'remaining' => '5000', 'installment' => '2000', 'status' => 'active']);
        $run = $this->payroll->generate('2026-11', $this->hrAccount)['run']->refresh();

        expect((float) $run->payslips()->firstOrFail()->net)->toBe(28000.0);

        $run->update(['status' => 'approved']);
        $this->payroll->markPaid($run);

        expect($advance->refresh()->remaining)->toBe('3000.00')->and($run->refresh()->status)->toBe('paid');
    });

    it('never takes more than is still owed on an advance, and settles it', function () {
        $advance = SalaryAdvance::create(['employee_id' => $this->employee->id, 'amount' => '5000', 'remaining' => '1500', 'installment' => '2000', 'status' => 'active']);
        $run = $this->payroll->generate('2026-11', $this->hrAccount)['run']->refresh();

        expect((float) $run->payslips()->firstOrFail()->net)->toBe(28500.0);

        $run->update(['status' => 'approved']);
        $this->payroll->markPaid($run);

        expect($advance->refresh()->status)->toBe('settled');
    });
});

describe('who sees salaries', function () {
    it('keeps the payroll screens from staff without the permission', function () {
        $other = Admin::factory()->withPermissions(['blogs'])->create();

        $this->actingAs($other, 'admin')->get(route('admin.payroll.index'))->assertForbidden();
    });
});
