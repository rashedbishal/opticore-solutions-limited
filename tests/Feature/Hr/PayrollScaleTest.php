<?php

use App\Models\Admin;
use App\Models\AttendanceSetting;
use App\Models\Employee;
use App\Support\AgencySettings;
use App\Support\Payroll\Payroll;
use Carbon\CarbonImmutable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 10:00'));
    Mail::fake();
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    AttendanceSetting::current()->forceFill(['weekly_off_days' => [5], 'half_day_after' => '10:00', 'lates_per_deducted_day' => 3])->save();
});

afterEach(fn () => Carbon::setTestNow());

/** @return array<int, Employee> */
function people(int $n): array
{
    $dept = insertRow('departments');
    $out = [];

    for ($i = 0; $i < $n; $i++) {
        [, $e] = staffMember(employee: ['joined_on' => '2025-01-01'], departmentId: $dept);
        insertRow('salaries', ['employee_id' => $e->id, 'gross' => 30000 + $i * 1000, 'effective_from' => '2025-01-01', 'pay_method' => 'bank']);
        $out[] = $e;
    }

    return $out;
}

function queriesFor(callable $fn): int
{
    DB::connection('admin')->flushQueryLog();
    DB::connection('admin')->enableQueryLog();
    $fn();
    $n = count(DB::connection('admin')->getQueryLog());
    DB::connection('admin')->disableQueryLog();

    return $n;
}

it('works out payslips with a number of reads that does not grow with the number of people', function () {
    people(3);
    $small = queriesFor(fn () => app(Payroll::class)->generate('2026-11', $this->boss));

    people(12);
    $large = queriesFor(fn () => app(Payroll::class)->generate('2026-11', $this->boss));

    // each payslip itself still costs its own insert (and audit line); the reads around it are shared: 4x the people must not mean 4x the queries
    expect($large)->toBeLessThan($small * 4 - 20);
    // 15 people, a few writes each, not ~9 reads each as before
    expect($large)->toBeLessThan(15 * 6 + 60);
});

it('gives exactly the same payslips from the shared reads as from reading person by person', function () {
    $people = people(4);
    [$a, $b, $c] = $people;
    $leaveType = insertRow('leave_types', ['name' => 'Annual', 'is_active' => true]);
    insertRow('attendance_records', ['employee_id' => $a->id, 'work_date' => '2026-11-02', 'started_at' => '2026-11-02 03:00:00', 'start_source' => 'web', 'is_off_day' => false]);
    insertRow('attendance_records', ['employee_id' => $a->id, 'work_date' => '2026-11-03', 'started_at' => '2026-11-03 05:30:00', 'start_source' => 'web', 'is_off_day' => false, 'late_minutes' => 20]);
    insertRow('attendance_records', ['employee_id' => $b->id, 'work_date' => '2026-11-06', 'started_at' => '2026-11-06 03:00:00', 'start_source' => 'web', 'is_off_day' => true]);
    insertRow('leave_requests', ['employee_id' => $b->id, 'leave_type_id' => $leaveType, 'from_date' => '2026-11-09', 'to_date' => '2026-11-10', 'days' => '2', 'status' => 'approved']);
    insertRow('leave_requests', ['employee_id' => $c->id, 'leave_type_id' => $leaveType, 'from_date' => '2026-11-12', 'to_date' => '2026-11-12', 'days' => '0.5', 'half_day' => true, 'status' => 'approved']);
    $optional = insertRow('company_holidays', ['holiday_on' => '2026-11-16', 'name' => 'Optional', 'is_optional' => true]);
    insertRow('company_holidays', ['holiday_on' => '2026-11-17', 'name' => 'Fixed', 'is_optional' => false]);
    DB::connection('admin')->table('optional_holiday_claims')->insert(['employee_id' => $a->id, 'company_holiday_id' => $optional, 'created_at' => now(), 'updated_at' => now()]);
    insertRow('pay_items', ['employee_id' => $a->id, 'name' => 'Transport', 'kind' => 'allowance', 'amount' => '1500', 'is_active' => true]);
    insertRow('pay_items', ['employee_id' => $c->id, 'name' => 'Loan fee', 'kind' => 'deduction', 'amount' => '500', 'is_active' => true]);
    insertRow('salary_advances', ['employee_id' => $b->id, 'amount' => '6000', 'remaining' => '4000', 'installment' => '2000', 'status' => 'active']);
    AgencySettings::set('attendance.off_day_pay_percent', 50);

    $shared = app(Payroll::class)->generate('2026-11', $this->boss)['run']->payslips()->orderBy('employee_id')->get(['employee_id', 'gross', 'unpaid_absence_days', 'absence_deduction', 'allowances', 'deductions', 'net', 'lines'])->toArray();

    // the same month again, with the shared reads switched off (what every other caller of the old code path would get)
    $payroll = app(Payroll::class);
    $reflect = new ReflectionClass($payroll);
    $each = [];

    foreach (Employee::query()->with('employmentType')->orderBy('id')->get() as $employee) {
        $month = CarbonImmutable::parse('2026-11-01')->startOfDay();
        $end = $month->endOfMonth()->startOfDay();
        $warnings = [];
        $slip = $reflect->getMethod('payslip');
        $row = $slip->invokeArgs($payroll, [$employee, $payroll->salaryOn($employee, $month->endOfMonth()), $month, $end, false, 0, &$warnings]);
        $each[] = collect($row)->only(['employee_id', 'gross', 'unpaid_absence_days', 'absence_deduction', 'allowances', 'deductions', 'net', 'lines'])->all();
    }

    foreach ($shared as $i => $row) {
        $expected = $each[$i];
        expect((string) $row['net'])->toBe((string) $expected['net'])
            ->and((float) $row['unpaid_absence_days'])->toBe((float) $expected['unpaid_absence_days'])
            ->and((string) $row['allowances'])->toBe((string) $expected['allowances'])
            ->and((string) $row['deductions'])->toBe((string) $expected['deductions'])
            ->and($row['lines'])->toEqual($expected['lines']);
    }

    expect(count($shared))->toBe(4);
});
