<?php

use App\Models\Admin;
use App\Models\Employee;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** One person with something on every screen of the section. */
function busyPerson(int $department, int $run, int $leaveType, int $viewerEmployee): Employee
{
    [, $e] = staffMember(departmentId: $department, employee: ['reports_to_employee_id' => $viewerEmployee]);
    $id = ['employee_id' => $e->id];
    $day = '2026-11-'.str_pad((string) random_int(1, 28), 2, '0', STR_PAD_LEFT);
    insertRow('attendance_records', $id + ['work_date' => '2026-12-14', 'started_at' => '2026-12-14 03:00']);
    insertRow('leave_requests', $id + ['leave_type_id' => $leaveType, 'from_date' => $day, 'to_date' => $day, 'days' => 1, 'status' => 'approved']);
    insertRow('salaries', $id + ['gross' => 30000, 'effective_from' => '2026-01-01', 'pay_method' => 'bank']);
    insertRow('pay_items', $id + ['name' => 'Food', 'kind' => 'allowance', 'amount' => 100]);
    insertRow('salary_advances', $id + ['amount' => 100, 'installment' => 10, 'remaining' => 100, 'status' => 'active']);
    insertRow('payslips', $id + ['payroll_run_id' => $run, 'gross' => 30000, 'net' => 30000, 'pay_method' => 'bank', 'lines' => '[]']);
    insertRow('disciplinary_records', $id);
    insertRow('employee_documents', $id);
    insertRow('evaluations', $id + ['period' => '2026-12', 'status' => 'submitted', 'total_score' => 5]);
    insertRow('job_applications', [], 'pgsql');
    insertRow('job_listings', [], 'pgsql');
    insertRow('meal_selections', ['admin_id' => $e->admin_id, 'date' => '2026-12-01', 'status' => 'accepted'], 'pgsql');

    return $e;
}

it('does not ask the database more for more people', function (string $who, string $route, array $with = []) {
    Carbon::setTestNow('2026-12-14 09:00');
    $department = insertRow('departments');
    [$viewerAccount, $viewer] = staffMember(departmentId: $department);
    DB::connection('admin')->table('departments')->where('id', $department)->update(['team_leader_employee_id' => $viewer->id]);
    $boss = Admin::factory()->create();
    $run = insertRow('payroll_runs', ['period' => '2026-11', 'status' => 'approved']);
    $type = insertRow('leave_types', ['is_active' => true]);
    $first = busyPerson($department, $run, $type, $viewer->id);
    $account = $who === 'staff' ? $viewerAccount : $boss;
    $url = route($route, array_map(fn (string $v): mixed => ['run' => $run, 'employee' => $first->id][$v] ?? $v, $with));

    $count = function () use ($account, $url, $route): int {
        $this->app['auth']->forgetGuards();
        $this->actingAs($account, 'admin');
        DB::enableQueryLog();
        DB::connection('admin')->enableQueryLog();
        DB::flushQueryLog();
        DB::connection('admin')->flushQueryLog();
        $response = $this->get($url);
        str_contains($route, 'bank-list') || str_contains($route, 'export') ? $response->streamedContent() : null;
        $response->assertOk();

        return count(DB::getQueryLog()) + count(DB::connection('admin')->getQueryLog());
    };

    $count(); // (fills caches)
    busyPerson($department, $run, $type, $viewer->id);
    $few = $count();
    foreach (range(1, 8) as $i) {
        busyPerson($department, $run, $type, $viewer->id);
    }

    expect($count())->toBeLessThanOrEqual($few + 2);
})->with([
    ['admin', 'admin.employees.index'], ['admin', 'admin.employees.create'], ['admin', 'admin.employees.setup.index'],
    ['admin', 'admin.employees.edit', ['employee' => 'employee']], ['admin', 'admin.employees.discipline.index'],
    ['admin', 'admin.employees.documents.index'], ['admin', 'admin.employees.paperwork.index'],
    ['admin', 'admin.attendance.index'], ['admin', 'admin.attendance.leave.index'], ['admin', 'admin.attendance.holidays.index'],
    ['admin', 'admin.evaluations.index'], ['admin', 'admin.evaluations.ranking.index'],
    ['admin', 'admin.payroll.index'], ['admin', 'admin.payroll.show', ['run' => 'run']], ['admin', 'admin.payroll.bank-list', ['run' => 'run']],
    ['admin', 'admin.job-applications.index'], ['admin', 'admin.job-listings.index'], ['admin', 'admin.meal-management.index'],
    ['admin', 'admin.meal-management.report.export', ['month' => '2026-12']], ['admin', 'admin.staff-chat.index'],
    ['staff', 'staff.home'], ['staff', 'staff.attendance'], ['staff', 'staff.leave'], ['staff', 'staff.evaluations'],
    ['staff', 'staff.payslips'], ['staff', 'staff.documents'], ['staff', 'staff.profile'], ['staff', 'staff.org-chart'],
    ['staff', 'staff.announcements'], ['staff', 'staff.alerts'], ['staff', 'staff.activity'],
]);
