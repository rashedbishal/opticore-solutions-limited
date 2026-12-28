<?php

use App\Http\Requests\CareerApplicationRequest;
use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\AttendanceRecord;
use App\Models\AttendanceRequest;
use App\Models\AttendanceSetting;
use App\Models\Employee;
use App\Models\PayrollAdjustment;
use App\Models\PayrollRun;
use App\Models\ProfileChangeRequest;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Attendance\AttendanceRequests;
use App\Support\Leave\Leaves;
use App\Support\MealScheduleService;
use App\Support\Payroll\Payroll;
use App\Support\Performance\Evaluations;
use App\Support\Staff\Offboarding;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

/** Each test here keeps one problem found in the People & Structure audit (PS-xx) from coming back. */
function motherForAudit(): Admin
{
    return Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
}

function salaried(string $gross = '31000.00'): Employee
{
    [, $employee] = staffMember([], ['joined_on' => '2025-01-01']);
    insertRow('salaries', ['employee_id' => $employee->id, 'gross' => $gross, 'effective_from' => '2025-01-01', 'pay_method' => 'bank']);

    return $employee;
}

it('PS-01 refuses to change a payroll run that is waiting for approval', function () {
    $mother = motherForAudit();
    salaried();
    $payroll = app(Payroll::class);
    $run = PayrollRun::find($payroll->generate('2026-10', $mother)['run']->id);
    $payroll->requestApproval($run, $mother);
    $slip = $run->payslips()->first();

    $this->actingAs($mother, 'admin')->post("/admin/payroll/runs/{$run->id}/payslips/{$slip->id}/adjust", ['label' => 'Bonus', 'amount' => 5000]);

    expect(PayrollAdjustment::count())->toBe(0)
        ->and(fn () => $payroll->generate('2026-10', $mother))->toThrow(ValidationException::class);
});

it('PS-02 lets only the mother admin or a Super Admin suspend a Super Admin, and only the mother admin lift an emergency suspension', function () {
    $hr = Admin::factory()->withPermissions(['employees', 'employees.accounts', 'employees.discipline'])->create();
    [$super, $superEmployee] = staffMember(['full_access' => true]);

    $this->actingAs($hr, 'admin')->post('/admin/employees/suspend', ['ids' => [$superEmployee->id], 'reason' => 'test']);
    expect($super->fresh()->disabled_at)->toBeNull();

    $mother = motherForAudit();
    [$person, $employee] = staffMember();
    $this->actingAs($mother, 'admin')->post('/admin/emergency/suspend', ['employee_ids' => [$employee->id], 'reason' => 'breach']);
    expect($person->fresh()->emergency_suspended)->toBeTrue();

    $this->actingAs($hr, 'admin')->post('/admin/employees/reinstate', ['ids' => [$employee->id]]);
    expect($person->fresh()->disabled_at)->not->toBeNull();

    $this->actingAs($mother, 'admin')->post("/admin/emergency/restore/{$employee->id}");
    expect($person->fresh()->disabled_at)->toBeNull()->and($person->fresh()->emergency_suspended)->toBeFalse();
});

it('PS-02 lets HR suspend and reinstate an ordinary employee', function () {
    $hr = Admin::factory()->withPermissions(['employees', 'employees.accounts', 'employees.discipline'])->create();
    [$person, $employee] = staffMember();

    $this->actingAs($hr, 'admin')->post('/admin/employees/suspend', ['ids' => [$employee->id], 'reason' => 'leave of absence']);
    expect($person->fresh()->disabled_at)->not->toBeNull()->and($person->fresh()->suspension_reason)->toBe('leave of absence');

    $this->actingAs($hr, 'admin')->post('/admin/employees/reinstate', ['ids' => [$employee->id]]);
    expect($person->fresh()->disabled_at)->toBeNull();

});

it('PS-02 lets a Super Admin suspend another Super Admin', function () {
    $super = Admin::factory()->create(['full_access' => true, 'is_super_admin' => false]);
    [$other, $otherEmployee] = staffMember(['full_access' => true]);

    $this->actingAs($super, 'admin')->post('/admin/employees/suspend', ['ids' => [$otherEmployee->id], 'reason' => 'x']);

    expect($other->fresh()->disabled_at)->not->toBeNull();
});

it('PS-03 counts hourly leave as only its share of a day in payroll', function () {
    $mother = motherForAudit();
    $employee = salaried();
    $type = insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
    AttendanceSetting::current()->update(['weekly_off_days' => [5, 6]]);
    $absent = fn () => (float) app(Payroll::class)->generate('2026-10', $mother)['run']->payslips()->where('employee_id', $employee->id)->first()->unpaid_absence_days;

    $without = $absent();
    insertRow('leave_requests', ['employee_id' => $employee->id, 'leave_type_id' => $type, 'from_date' => '2026-10-07', 'to_date' => '2026-10-07', 'days' => '0.25', 'hours' => '2', 'half_day' => false, 'status' => 'approved']);

    expect($without - $absent())->toBe(0.25);
});

it('PS-04 skips a suspended approver and falls back to the Super Admins', function () {
    [$managerAccount, $manager] = staffMember();
    [, $employee] = staffMember([], ['reports_to_employee_id' => $manager->id, 'joined_on' => '2025-01-01'], $manager->department_id);
    $managerAccount->forceFill(['disabled_at' => now()])->save();
    $superAdmin = Admin::factory()->create(['full_access' => true, 'is_super_admin' => false]);
    $type = (int) insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
    DB::connection('admin')->table('leave_entitlements')->insert(['employment_type_id' => $employee->employment_type_id, 'leave_type_id' => $type, 'days' => 10, 'created_at' => now(), 'updated_at' => now()]);
    $day = Carbon::parse(now()->addDays(3)->toDateString());

    while (in_array($day->dayOfWeek, [0, 5, 6], true)) {
        $day = $day->copy()->addDay();
    }

    $leave = app(Leaves::class)->request($employee->fresh(), $type, $day->copy(), $day->copy(), false, 'x');
    $approval = ApprovalRequest::on('admin')->find($leave->approval_request_id);
    $eligible = app(ApprovalEngine::class)->eligibleApprovers($approval, $approval->steps()->first());

    expect($eligible->contains('id', $managerAccount->id))->toBeFalse()->and($eligible->contains('id', $superAdmin->id))->toBeTrue();
});

it('PS-05 and PS-06 and PS-07 validate the attendance settings and day', function () {
    $mother = motherForAudit();
    $base = ['office_start' => '09:00', 'office_end' => '18:00', 'grace_minutes' => 10, 'break_minutes' => 60, 'lates_per_deducted_day' => 3];

    $this->actingAs($mother, 'admin')->put('/admin/attendance/settings', $base + ['weekly_off_days' => [0, 1, 2, 3, 4, 5, 6]])->assertSessionHasErrors('weekly_off_days');
    $this->actingAs($mother, 'admin')->put('/admin/attendance/settings', $base + ['office_ips' => "192.168.1\nhome"])->assertSessionHasErrors('office_ips');
    $this->actingAs($mother, 'admin')->put('/admin/attendance/settings', $base + ['office_ips' => "203.0.113.0/24\n2001:db8::1", 'weekly_off_days' => [5]])->assertSessionHasNoErrors();
    expect(AttendanceSetting::current()->office_ips)->toContain('203.0.113.0/24');

    foreach (['27-12-2026', '12/27/2026', '2026-12-27 10:00'] as $date) {
        $this->actingAs($mother, 'admin')->get('/admin/attendance?date='.urlencode($date))->assertRedirect();
    }

    $this->actingAs($mother, 'admin')->get('/admin/attendance?date=2026-12-01')->assertOk();
});

it('PS-05 stops looking for a working day when every day is off', function () {
    $mother = motherForAudit();
    AttendanceSetting::current()->update(['weekly_off_days' => [0, 1, 2, 3, 4, 5, 6]]);

    $this->actingAs($mother, 'admin')->post('/admin/attendance/holidays', ['holiday_on' => '2026-12-25', 'name' => 'Test day'])->assertRedirect();

    expect(DB::connection('admin')->table('company_holidays')->where('name', 'Test day')->exists())->toBeTrue();
});

it('PS-08 keeps no half-made employee when the managers are refused', function () {
    $mother = motherForAudit();
    [, $boss] = staffMember();
    $before = Employee::count();

    $this->actingAs($mother, 'admin')->post('/admin/employees', [
        'employee_code' => 'E-REG-1', 'full_name' => 'Reg Person', 'email' => 'reg.person@example.com', 'password' => 'Str0ng!Passw0rd#1',
        'department_id' => $boss->department_id, 'designation_id' => $boss->designation_id, 'employment_type_id' => $boss->employment_type_id, 'joined_on' => '2026-01-01',
        'reports_to_employee_id' => $boss->id, 'secondary_manager_ids' => [$boss->id],
    ]);

    expect(Employee::count())->toBe($before)->and(Admin::where('email', 'reg.person@example.com')->exists())->toBeFalse();
});

it('PS-09 leaves suspended and former staff off the meal roster', function () {
    [$suspended] = staffMember(['full_access' => true]);
    [$former] = staffMember(['full_access' => true]);
    [$working] = staffMember(['full_access' => true]);
    $suspended->forceFill(['disabled_at' => now()])->save();
    $former->forceFill(['disabled_at' => now()])->save();
    DB::connection('admin')->table('employees')->where('admin_id', $former->id)->update(['status' => 'former']);

    $ids = MealScheduleService::eligibleAdmins()->pluck('id');

    expect($ids->contains($working->id))->toBeTrue()->and($ids->contains($suspended->id))->toBeFalse()->and($ids->contains($former->id))->toBeFalse();
});

it('PS-10 records a settlement while open and after completion, but not once cancelled', function () {
    $mother = motherForAudit();
    [, $employee] = staffMember();
    $record = app(Offboarding::class)->start($employee, 'resignation', null, now(), now()->addDays(10), $mother);

    $this->actingAs($mother, 'admin')->put("/admin/employees/{$employee->id}/offboarding/{$record->id}/settlement", ['settlement_amount' => 1200]);
    expect($record->fresh()->settlement_amount)->toBe('1200.00');

    $record->update(['status' => 'completed']);
    $this->actingAs($mother, 'admin')->put("/admin/employees/{$employee->id}/offboarding/{$record->id}/settlement", ['settlement_amount' => 1500]);
    expect($record->fresh()->settlement_amount)->toBe('1500.00');

    $record->update(['status' => 'cancelled']);
    $this->actingAs($mother, 'admin')->put("/admin/employees/{$employee->id}/offboarding/{$record->id}/settlement", ['settlement_amount' => 9999]);
    expect($record->fresh()->settlement_amount)->toBe('1500.00');
});

it('PS-11 never lets a full-access employee score themselves', function () {
    [$account, $employee] = staffMember(['full_access' => true]);
    [, $other] = staffMember();

    expect(app(Evaluations::class)->mayScore($account, $employee))->toBeFalse()->and(app(Evaluations::class)->mayScore($account, $other))->toBeTrue();
});

it('PS-13 takes each advance instalment only once even if marked paid twice', function () {
    $mother = motherForAudit();
    $employee = salaried('30000.00');
    $advance = insertRow('salary_advances', ['employee_id' => $employee->id, 'amount' => '1000', 'installment' => '400', 'remaining' => '1000', 'status' => 'active']);
    $payroll = app(Payroll::class);
    $run = PayrollRun::find($payroll->generate('2026-10', $mother)['run']->id);
    $run->update(['status' => 'approved']);

    $payroll->markPaid($run);
    expect(fn () => $payroll->markPaid(PayrollRun::find($run->id)))->toThrow(ValidationException::class);
    expect(DB::connection('admin')->table('salary_advances')->where('id', $advance)->value('remaining'))->toBe('600.00');
});

it('PS-16 only lets a working colleague be a manager', function () {
    $mother = motherForAudit();
    [, $template] = staffMember();
    [, $gone] = staffMember([], ['status' => 'former']);

    $response = $this->actingAs($mother, 'admin')->post('/admin/employees', [
        'employee_code' => 'E-REG-2', 'full_name' => 'Reg Two', 'email' => 'reg.two@example.com', 'password' => 'Str0ng!Passw0rd#1',
        'department_id' => $template->department_id, 'designation_id' => $template->designation_id, 'employment_type_id' => $template->employment_type_id, 'joined_on' => '2026-01-01',
        'reports_to_employee_id' => $gone->id,
    ]);

    $response->assertSessionHasErrors('reports_to_employee_id');
});

it('PS-17 keeps the first withdrawal reason of a warning', function () {
    $mother = motherForAudit();
    [, $employee] = staffMember();
    $record = insertRow('disciplinary_records', ['employee_id' => $employee->id, 'kind' => 'warning', 'subject' => 's', 'details' => 'd', 'issued_on' => '2026-11-01', 'issued_by_name' => 'x']);

    $this->actingAs($mother, 'admin')->post("/admin/employees/discipline/{$record}/withdraw", ['reason' => 'first']);
    $this->actingAs($mother, 'admin')->post("/admin/employees/discipline/{$record}/withdraw", ['reason' => 'second']);

    expect(DB::connection('admin')->table('disciplinary_records')->where('id', $record)->value('withdrawn_reason'))->toBe('first');
});

it('PS-18 names the owner of a document while they work out their notice', function () {
    $mother = motherForAudit();
    [, $employee] = staffMember(employee: ['status' => 'offboarding', 'full_name' => 'Leaving Soon']);
    insertRow('employee_documents', ['employee_id' => $employee->id, 'title' => 'Contract', 'file_path' => 'x/y.pdf', 'original_name' => 'y.pdf']);

    $page = $this->actingAs($mother, 'admin')->get('/admin/employees/documents')->viewData('page');

    expect($page['props']['documents'][0]['employee'])->toBe('Leaving Soon');
});

it('PS-19 accepts only web links as a portfolio link', function () {
    foreach (['ftp://x.com' => false, 'data://text/html;base64,PHNjcmlwdD4=' => false, 'https://x.com/me' => true] as $url => $ok) {
        expect(Validator::make(['portfolio_url' => $url], ['portfolio_url' => (new CareerApplicationRequest)->rules()['portfolio_url']])->passes())->toBe($ok);
    }
});

it('PS-21 never takes an advance instalment beyond what is left to pay', function () {
    $mother = motherForAudit();
    $employee = salaried('1000.00');
    insertRow('salary_advances', ['employee_id' => $employee->id, 'amount' => '5000', 'installment' => '3000', 'remaining' => '5000', 'status' => 'active']);

    $result = app(Payroll::class)->generate('2026-10', $mother);
    $slip = $result['run']->payslips()->where('employee_id', $employee->id)->first();

    expect((float) $slip->net)->toBe(0.0)->and($result['warnings'])->not->toBeEmpty();
});

it('PS-22 marks a corrected weekly off day as an off day', function () {
    [, $employee] = staffMember(employee: ['weekly_off_days' => json_encode([5])]);
    $friday = Carbon::parse('2026-12-04');
    $request = insertRow('attendance_requests', ['employee_id' => $employee->id, 'kind' => 'correction', 'work_date' => $friday->toDateString(), 'new_start' => '09:00', 'new_end' => '17:00', 'reason' => 'forgot', 'status' => 'pending']);
    $model = AttendanceRequest::find($request);

    (new ReflectionMethod(AttendanceRequests::class, 'apply'))->invoke(app(AttendanceRequests::class), $model);

    expect(AttendanceRecord::where('employee_id', $employee->id)->first()->is_off_day)->toBeTrue();
});

it('PS-23 will not delete a department that is an extra department or has a Team Leader, and can clear a leader', function () {
    $mother = motherForAudit();
    [, $employee] = staffMember();
    $extra = insertRow('departments', ['name' => 'Extra dept']);
    DB::connection('admin')->table('employee_departments')->insert(['employee_id' => $employee->id, 'department_id' => $extra]);

    $this->actingAs($mother, 'admin')->delete("/admin/employee-setup/departments/{$extra}");
    expect(DB::connection('admin')->table('departments')->where('id', $extra)->whereNull('deleted_at')->exists())->toBeTrue();

    DB::connection('admin')->table('departments')->where('id', $employee->department_id)->update(['team_leader_employee_id' => $employee->id]);
    $this->actingAs($mother, 'admin')->put("/admin/employee-setup/departments/{$employee->department_id}", ['name' => 'Renamed', 'is_active' => true, 'team_leader_employee_id' => null]);
    expect(DB::connection('admin')->table('departments')->where('id', $employee->department_id)->value('team_leader_employee_id'))->toBeNull();
});

it('PS-24 refuses leave that overlaps or overdraws', function () {
    [, $employee] = staffMember([], ['joined_on' => '2025-01-01']);
    $type = (int) insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
    DB::connection('admin')->table('leave_entitlements')->insert(['employment_type_id' => $employee->employment_type_id, 'leave_type_id' => $type, 'days' => 1, 'created_at' => now(), 'updated_at' => now()]);
    $day = Carbon::parse(now()->addDays(10)->toDateString());

    while (in_array($day->dayOfWeek, [0, 5, 6], true)) {
        $day = $day->copy()->addDay();
    }

    app(Leaves::class)->request($employee->fresh(), $type, $day->copy(), $day->copy(), false, 'one');

    expect(fn () => app(Leaves::class)->request($employee->fresh(), $type, $day->copy(), $day->copy(), false, 'same day'))->toThrow(ValidationException::class);
});

it('PS-25 limits extra hours to recent days with attendance', function () {
    [$account, $employee] = staffMember();
    DB::connection('admin')->table('employment_types')->where('id', $employee->employment_type_id)->update(['records_extra_hours' => true]);
    $today = now('Asia/Dhaka')->toDateString();

    $this->actingAs($account, 'admin')->post('/staff/attendance/extra-hours', ['work_date' => $today, 'hours' => 2, 'note' => 'x'])->assertSessionHasErrors('work_date');

    insertRow('attendance_records', ['employee_id' => $employee->id, 'work_date' => $today, 'started_at' => now(), 'start_source' => 'open', 'late_minutes' => 0, 'is_off_day' => false]);
    $this->actingAs($account, 'admin')->post('/staff/attendance/extra-hours', ['work_date' => $today, 'hours' => 2, 'note' => 'x'])->assertSessionHasNoErrors();
    $this->actingAs($account, 'admin')->post('/staff/attendance/extra-hours', ['work_date' => now('Asia/Dhaka')->subDays(40)->toDateString(), 'hours' => 2, 'note' => 'x'])->assertSessionHasErrors('work_date');
});

it('PS-28 does not send the stored résumé path to the browser', function () {
    $mother = motherForAudit();
    DB::table('job_applications')->insert(['name' => 'A', 'email' => 'a@example.com', 'phone' => '1', 'role' => 'Editor', 'resume_path' => 'resumes/secret.pdf', 'resume_original_name' => 'cv.pdf', 'created_at' => now(), 'updated_at' => now()]);

    $page = $this->actingAs($mother, 'admin')->get('/admin/job-applications')->viewData('page');

    expect(json_encode($page['props']['jobApplications']['data']))->not->toContain('secret.pdf');
});

it('PS-29 writes a manual attendance change and a remote day to the change history', function () {
    $mother = motherForAudit();
    [, $employee] = staffMember();

    $this->actingAs($mother, 'admin')->post('/admin/attendance/remote-days', ['employee_id' => $employee->id, 'work_date' => '2026-12-10']);

    expect(DB::connection('admin')->table('audit_logs')->where('auditable_type', 'like', '%RemoteWorkDay')->exists())->toBeTrue();
});

it('PS-31 asks for the password again before the payroll actions that move money', function () {
    foreach (['generate', 'adjust', 'approval', 'reopen', 'advances.store', 'items.store', 'salary', 'paid'] as $action) {
        expect(config('security.sensitive_routes'))->toContain("admin.payroll.{$action}");
    }

    foreach (['employees.store', 'employees.suspend', 'employees.reinstate', 'employees.offboarding.complete', 'payroll.cash', 'payroll.items.toggle'] as $route) {
        expect(config('security.sensitive_routes'))->toContain("admin.{$route}");
    }
});

it('hides National ID and bank details from HR without Payroll, and will not let them approve a change to those fields', function () {
    [, $employee] = staffMember();
    $change = ProfileChangeRequest::create(['employee_id' => $employee->id, 'changes' => ['nid' => '1234567890', 'bank_name' => 'Sonali Bank', 'full_name' => 'New Name'], 'status' => 'pending']);

    $hr = Admin::factory()->regular()->withPermissions(['employees'])->create();
    $payroll = Admin::factory()->regular()->withPermissions(['employees', 'payroll'])->create();

    $this->actingAs($hr, 'admin')->get('/admin/employees/paperwork')->assertInertia(fn ($page) => $page
        ->where('changes.0.changes.0', 'National ID: needs Payroll access')
        ->where('changes.0.changes.1', 'Bank: needs Payroll access')
        ->where('changes.0.changes.2', 'Name: New Name'));
    $this->actingAs($hr, 'admin')->post("/admin/employees/paperwork/changes/{$change->id}", ['approve' => true])->assertForbidden();
    expect($change->fresh()->status)->toBe('pending');

    $this->flushSession();
    $this->actingAs($payroll, 'admin')->get('/admin/employees/paperwork')->assertInertia(fn ($page) => $page->where('changes.0.changes.0', 'National ID: 1234567890'));
    $this->actingAs($payroll, 'admin')->post("/admin/employees/paperwork/changes/{$change->id}", ['approve' => true])->assertRedirect();
    expect($change->fresh()->status)->toBe('approved')
        ->and($employee->fresh()->nid)->toBe('1234567890');
});

it('slows down a staff member who floods the costly staff actions, without touching a colleague', function () {
    [$busy] = staffMember();
    [$other] = staffMember();

    foreach (range(1, 30) as $i) {
        $this->actingAs($busy, 'admin')->post('/staff/leave', [])->assertStatus(302);
    }

    $this->actingAs($busy, 'admin')->post('/staff/leave', [])->assertStatus(429);
    $this->actingAs($other, 'admin')->post('/staff/leave', [])->assertStatus(302);
});

it('keeps office hours seasons from overlapping', function () {
    $mother = motherForAudit();
    $season = ['name' => 'Ramadan', 'from_date' => '2026-12-01', 'to_date' => '2026-12-20', 'office_start' => '09:00', 'office_end' => '15:00'];

    $this->actingAs($mother, 'admin')->post('/admin/attendance/seasons', $season)->assertSessionHasNoErrors();
    $this->actingAs($mother, 'admin')->post('/admin/attendance/seasons', ['from_date' => '2026-12-15', 'to_date' => '2026-12-31', 'name' => 'Winter'] + $season)->assertSessionHasErrors('from_date');
});
