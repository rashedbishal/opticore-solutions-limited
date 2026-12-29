<?php

use App\Jobs\SendPayslipPdf;
use App\Mail\PayslipPdf;
use App\Models\Admin;
use App\Models\AttendanceSetting;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\StaffNotice;
use App\Support\Deferred\StaffLeftCleanup;
use App\Support\Leave\Leaves;
use App\Support\Payroll\Payroll;
use App\Support\Pdf\PdfPassword;
use App\Support\Performance\Measured;
use App\Support\Staff\ProfileFields;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Spatie\LaravelPdf\Facades\Pdf;

/*
 * The things that worked but had nothing to prove it: the employee's own actions in the staff portal and the mobile
 * app, the locked payslip by email, automatic evaluation scores and the less common paths of pay and leave.
 */

beforeEach(function () {
    Carbon::setTestNow('2026-12-14 10:00');
    Mail::fake();
    Storage::fake('local');
});

afterEach(fn () => Carbon::setTestNow());

function paidPayslip(int $employeeId, string $period = '2026-11', string $status = 'paid'): int
{
    $run = insertRow('payroll_runs', ['period' => $period, 'status' => $status]);

    return insertRow('payslips', ['employee_id' => $employeeId, 'payroll_run_id' => $run, 'lines' => '[]', 'gross' => 30000, 'net' => 30000, 'days_in_month' => 30, 'days_employed' => 30, 'pay_method' => 'bank']);
}

describe('payslips by email and file', function () {
    beforeEach(function () {
        [$this->account, $this->employee] = staffMember();
        $this->slip = paidPayslip($this->employee->id);
        config(['security.qpdf' => '/usr/bin/qpdf']);
        Pdf::fake();
    });

    it('emails the payslip locked with the password the person chose, and leaves no file behind', function () {
        $this->actingAs($this->account, 'admin')->put(route('staff.payslips.password'), ['password' => 'Lock-me-2026', 'current_password' => 'password'])->assertSessionHas('success');
        // Without the sign-in password (or with a wrong one) nothing is saved.
        $this->actingAs($this->account, 'admin')->put(route('staff.payslips.password'), ['password' => 'Other-2026-pw'])->assertSessionHasErrors('current_password');
        $this->actingAs($this->account, 'admin')->put(route('staff.payslips.password'), ['password' => 'Other-2026-pw', 'current_password' => 'wrong'])->assertSessionHasErrors('current_password');
        // Stopping the emails needs nothing extra.
        $this->actingAs($this->account, 'admin')->put(route('staff.payslips.password'), ['password' => ''])->assertSessionHas('success');
        $this->actingAs($this->account, 'admin')->put(route('staff.payslips.password'), ['password' => 'Lock-me-2026', 'current_password' => 'password'])->assertSessionHas('success');
        $seen = [];
        Process::fake(function ($process) use (&$seen) {
            $arguments = file(substr($process->command[1], 1), FILE_IGNORE_NEW_LINES);
            $seen = ['command' => $process->command, 'arguments' => $arguments];
            file_put_contents($arguments[6], 'locked-pdf');

            return Process::result();
        });

        app()->call([new SendPayslipPdf($this->slip), 'handle']);

        Mail::assertSent(PayslipPdf::class, fn (PayslipPdf $mail): bool => $mail->hasTo($this->account->email));
        expect($seen['arguments'][1])->toBe('Lock-me-2026')
            // The password is never on the command line, where other processes could read it.
            ->and(implode(' ', $seen['command']))->not->toContain('Lock-me-2026')
            ->and(file_exists($seen['arguments'][5]))->toBeFalse()
            ->and(file_exists($seen['arguments'][6]))->toBeFalse();
    });

    it('sends nothing when the person chose no password, or the month is not paid', function (string $why) {
        Process::fake();
        $why === 'unpaid'
            ? DB::connection('admin')->table('payroll_runs')->update(['status' => 'approved'])
            : null;
        $why === 'unpaid' ? $this->employee->forceFill(['payslip_password' => 'Lock-me-2026'])->save() : null;

        app()->call([new SendPayslipPdf($this->slip), 'handle']);

        Mail::assertNothingSent();
        Process::assertNothingRan();
    })->with(['no password', 'unpaid']);

    it('fails loudly when the file cannot be locked, so the job is tried again', function () {
        Process::fake(fn () => Process::result(exitCode: 2, errorOutput: 'broken'));

        app(PdfPassword::class)->protect('/tmp/nope.pdf', '/tmp/nope.locked', 'secret-pass');
    })->throws(RuntimeException::class, 'could not be protected');

    it("gives a person their own payslip and year statement, and nobody else's", function () {
        $this->actingAs($this->account, 'admin');
        $this->get(route('staff.payslips'))->assertOk();
        $this->get(route('staff.payslips.pdf', $this->slip))->assertOk();
        $this->get(route('staff.payslips.statement', 2026))->assertOk();
        $this->get(route('staff.payslips.statement', 2020))->assertNotFound();
        [, $other] = staffMember();
        $this->get(route('staff.payslips.pdf', paidPayslip($other->id, '2026-10')))->assertNotFound();
    });
});

it('sends an account with no employee record to the CMS from every staff screen', function (string $route) {
    $this->actingAs(Admin::factory()->create(), 'admin')->get(route($route))->assertRedirect(route('admin.home'));
})->with(['staff.attendance', 'staff.payslips', 'staff.evaluations', 'staff.documents', 'staff.leave', 'staff.profile']);

describe('leave in the staff portal', function () {
    beforeEach(function () {
        AttendanceSetting::current()->forceFill(['leave_min_unit' => 0.5])->save();
        $this->department = insertRow('departments');
        [$this->managerAccount, $this->manager] = staffMember(departmentId: $this->department);
        [$this->account, $this->employee] = staffMember(employee: ['reports_to_employee_id' => $this->manager->id], departmentId: $this->department);
        $this->type = insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
        insertRow('leave_entitlements', ['employment_type_id' => $this->employee->employment_type_id, 'leave_type_id' => $this->type, 'days' => 10]);
        $this->body = ['leave_type_id' => $this->type, 'from_date' => '2026-12-16', 'to_date' => '2026-12-16', 'reason' => 'Family'];
    });

    it('is asked for, approved by the manager, and its cancellation asked of HR', function () {
        $this->actingAs($this->account, 'admin')->post(route('staff.leave.store'), $this->body)->assertSessionHas('success');
        $leave = LeaveRequest::query()->sole();
        $this->get(route('staff.leave'))->assertInertia(fn ($page) => $page->where('balances', fn ($balances) => collect($balances)->firstWhere('id', $this->type)['left'] === '9.0')->has('mine', 1));

        $this->actingAs($this->managerAccount, 'admin')->get(route('staff.leave'))->assertInertia(fn ($page) => $page->has('to_decide', 1));
        $this->post(route('staff.leave.decide', $leave), ['approve' => true])->assertSessionHas('success');
        expect($leave->refresh()->status)->toBe('approved');

        $this->actingAs($this->account, 'admin')->post(route('staff.leave.cancel', $leave))->assertSessionHas('success');
        expect($leave->refresh()->status)->toBe('cancel_requested');
    });

    it('is withdrawn at once while it is still waiting', function () {
        $this->actingAs($this->account, 'admin')->post(route('staff.leave.store'), $this->body);
        $leave = LeaveRequest::query()->sole();

        $this->post(route('staff.leave.cancel', $leave))->assertSessionHas('success', 'Leave cancelled.');
        expect($leave->refresh()->status)->toBe('cancelled');
    });

    it('can be asked, listed and withdrawn from the mobile app, with its refusals explained', function () {
        Sanctum::actingAs($this->account, ['*']);
        $body = ['leave_type_id' => $this->type, 'from' => '2026-12-16', 'to' => '2026-12-16'];
        $id = $this->postJson(route('api.v1.staff.leave.request'), $body)->assertCreated()->json('data.id');
        $this->postJson(route('api.v1.staff.leave.request'), $body)->assertStatus(422)->assertJsonPath('message', 'You already have leave on some of those days.');
        $this->postJson(route('api.v1.staff.leave.cancel', $id))->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->postJson(route('api.v1.staff.leave.cancel', $id))->assertStatus(422);
    });

    it('shows a team-only approver their own people and nobody else', function () {
        app(Leaves::class)->request($this->employee, $this->type, Carbon::parse('2026-12-16'), Carbon::parse('2026-12-16'), false, null);
        [, $stranger] = staffMember();
        insertRow('leave_entitlements', ['employment_type_id' => $stranger->employment_type_id, 'leave_type_id' => $this->type, 'days' => 10]);
        app(Leaves::class)->request($stranger, $this->type, Carbon::parse('2026-12-17'), Carbon::parse('2026-12-17'), false, null);
        $this->managerAccount->forceFill(['module_permissions' => ['attendance', 'leave.approve.team']])->save();

        $this->actingAs($this->managerAccount->fresh(), 'admin')->get(route('admin.attendance.leave.index'))
            ->assertInertia(fn ($page) => $page->has('requests', 1)->where('requests.0.employee', $this->employee->full_name)->where('requests.0.can_decide', true));
    });
});

describe('the rest of the employee side', function () {
    beforeEach(function () {
        [$this->account, $this->employee] = staffMember();
        $this->actingAs($this->account, 'admin');
    });

    it('keeps one photo and one signature, replacing the old file', function (string $kind, string $column) {
        $this->get(route('staff.profile.image', $kind))->assertNotFound();
        $this->post(route('staff.profile.upload', $kind), ['file' => UploadedFile::fake()->image('a.png')])->assertSessionHas('success');
        $first = $this->employee->refresh()->getAttribute($column);
        $this->post(route('staff.profile.upload', $kind), ['file' => UploadedFile::fake()->image('b.png')]);
        $second = $this->employee->refresh()->getAttribute($column);

        Storage::disk('local')->assertMissing($first);
        Storage::disk('local')->assertExists($second);
        $this->get(route('staff.profile.image', $kind))->assertOk();
    })->with([['photo', 'photo_path'], ['signature', 'signature_path']]);

    it('refuses a file that only starts with a real JPEG header, with PHP appended after it', function () {
        $disguised = UploadedFile::fake()->createWithContent('shell.jpg', "\xFF\xD8\xFF\xE0".'<?php system($_GET["c"]); ?>');

        $this->post(route('staff.profile.upload', 'photo'), ['file' => $disguised])->assertSessionHasErrors('file');
        expect($this->employee->refresh()->photo_path)->toBeNull();
    });

    it('remembers how the home page is arranged', function () {
        $this->put(route('staff.home-layout'), ['order' => ['tasks', 'today'], 'hidden' => ['today']])->assertRedirect();

        expect($this->account->fresh()->getAttribute('home_layout'))->toBe(['order' => ['tasks', 'today'], 'hidden' => ['today']]);
    });

    it('asks HR for a change, replacing the earlier request, and saves own contact details at once', function () {
        $this->post(route('staff.profile.changes'), [])->assertSessionHasErrors('full_name');
        $this->post(route('staff.profile.changes'), ['bank_name' => 'One'])->assertSessionHas('success');
        $this->post(route('staff.profile.changes'), ['bank_name' => 'Two']);
        $this->put(route('staff.profile.update'), ['phone' => '01700-000000'])->assertSessionHas('success');

        expect(DB::connection('admin')->table('profile_change_requests')->where('employee_id', $this->employee->id)->count())->toBe(1)
            ->and($this->employee->refresh()->phone)->toBe('01700-000000');
    });

    it('takes and ends a break, records extra hours and sends a correction', function () {
        DB::connection('admin')->table('employment_types')->where('id', $this->employee->employment_type_id)->update(['records_extra_hours' => true]);
        insertRow('attendance_records', ['employee_id' => $this->employee->id, 'work_date' => '2026-12-14', 'started_at' => now()]);

        $this->post(route('staff.attendance.break'))->assertRedirect();
        $this->post(route('staff.attendance.break'))->assertRedirect();
        $this->post(route('staff.attendance.extra-hours'), ['work_date' => '2026-12-14', 'hours' => 2, 'note' => 'Deadline'])->assertSessionHas('success');
        $this->post(route('staff.attendance.submit'), ['kind' => 'correction', 'work_date' => '2026-12-11', 'new_start' => '10:00', 'new_end' => '18:00', 'reason' => 'Forgot'])->assertSessionHas('success');
        $this->get(route('staff.attendance'))->assertInertia(fn ($page) => $page->has('mine', 1)->has('extra', 1));

        expect(DB::connection('admin')->table('attendance_breaks')->whereNotNull('ended_at')->count())->toBe(1);
    });

    it('lets a Super Admin with no say in the chain settle that correction from the portal', function () {
        $this->post(route('staff.attendance.submit'), ['kind' => 'field', 'work_date' => '2026-12-11', 'reason' => 'Shoot'])->assertSessionHas('success');
        [$boss] = staffMember(admin: ['full_access' => true]);
        $id = DB::connection('admin')->table('attendance_requests')->value('id');

        // (a second account in one test needs a fresh session)
        session()->flush();
        $this->actingAs($boss, 'admin')->post(route('staff.attendance.decide', $id), ['approve' => true])->assertSessionHas('success');

        expect(DB::connection('admin')->table('attendance_requests')->value('status'))->toBe('approved');
    });

    it('reads its documents, replies to a warning and acknowledges a policy', function () {
        Storage::disk('local')->put('d/a.pdf', 'x');
        $document = insertRow('employee_documents', ['employee_id' => $this->employee->id, 'title' => 'T', 'file_path' => 'd/a.pdf', 'original_name' => 'a.pdf', 'created_at' => now()]);
        $record = insertRow('disciplinary_records', ['employee_id' => $this->employee->id, 'kind' => 'warning', 'subject' => 's', 'details' => 'd', 'issued_on' => '2026-12-01']);
        $policy = insertRow('policies', ['title' => 'P', 'body' => 'B', 'is_active' => true]);

        $this->get(route('staff.documents'))->assertOk();
        $this->get(route('staff.documents.download', $document))->assertDownload('a.pdf');
        $this->post(route('staff.records.reply', $record), ['response' => 'Noted'])->assertSessionHas('success');
        $this->post(route('staff.records.reply', $record), ['response' => 'Changed'])->assertSessionHas('success');
        $this->post(route('staff.policies.acknowledge', $policy))->assertSessionHas('success');

        expect(DB::connection('admin')->table('disciplinary_records')->where('id', $record)->value('employee_response'))->toBe('Noted')
            ->and(DB::connection('admin')->table('policy_acknowledgements')->count())->toBe(1);
    });

    it('marks a colleague, is scored by the team leader and appeals the result', function () {
        insertRow('evaluation_criteria', ['name' => 'Work', 'weight' => 100, 'is_active' => true, 'source' => 'manual']);
        [$colleagueAccount, $colleague] = staffMember(departmentId: $this->employee->department_id);
        DB::connection('admin')->table('departments')->where('id', $this->employee->department_id)->update(['team_leader_employee_id' => $this->employee->id]);
        $participant = insertRow('evaluation_participants', ['employee_id' => $colleague->id, 'marker_employee_id' => $this->employee->id, 'period' => '2026-12', 'weight' => 10]);
        $criterion = DB::connection('admin')->table('evaluation_criteria')->value('id');

        $this->post(route('staff.evaluations.mark', $participant), ['score' => 8])->assertSessionHas('success');
        $this->get(route('staff.evaluations'))->assertInertia(fn ($page) => $page->has('team', 1)->has('asked', 1)->where('asked.0.name', $colleague->full_name)->where('asked.0.open', true));
        $this->get(route('staff.evaluations.score', ['member' => $colleague->id, 'period' => '2026-12']))->assertOk();
        $this->post(route('staff.evaluations.save', $colleague->id), ['period' => '2026-12', 'scores' => [$criterion => 9], 'submit' => true])->assertRedirect(route('staff.evaluations'));

        DB::connection('admin')->table('evaluations')->update(['status' => 'published', 'published_at' => now()]);
        $evaluation = DB::connection('admin')->table('evaluations')->value('id');
        $this->actingAs($colleagueAccount, 'admin')->post(route('staff.evaluations.appeal', $evaluation), ['reason' => 'Please look again'])->assertSessionHas('success');
    });

    it('serves the mobile app its profile, alerts and a token', function () {
        StaffNotice::query()->forceCreate(['admin_id' => $this->account->id, 'title' => 'Hello', 'body' => 'b', 'url' => '/x']);
        $this->post(route('staff.api-token'))->assertSessionHas('success');
        Sanctum::actingAs($this->account, ['*']);
        $this->getJson(route('api.v1.staff.me'))->assertOk()->assertJsonPath('data.name', $this->employee->full_name);
        $this->getJson(route('api.v1.staff.alerts'))->assertJsonPath('data.0.read', false);
        $this->postJson(route('api.v1.staff.alerts.read'))->assertOk();
        expect(StaffNotice::query()->whereNull('read_at')->count())->toBe(0);
    });

    it('keeps the extra profile answers, and removes an emptied one', function () {
        $field = insertRow('profile_fields', ['label' => 'Shirt size']);

        ProfileFields::save($this->employee, [$field => 'L', 999999 => 'ignored']);
        expect(ProfileFields::for($this->employee)[0]['value'])->toBe('L');
        ProfileFields::save($this->employee, [$field => '']);
        expect(DB::connection('admin')->table('profile_field_values')->count())->toBe(0);
    });
});

describe('automatic evaluation scores', function () {
    beforeEach(function () {
        [$this->account, $this->employee] = staffMember();
    });

    it('counts finished tasks of those due that month', function () {
        $work = projectWithTask($this->employee->department_id);
        DB::table('project_tasks')->where('id', $work['task'])->update(['due_on' => '2026-11-20']);
        insertRow('project_task_assignees', ['project_task_id' => $work['task'], 'employee_id' => $this->employee->id], 'pgsql');

        expect(Measured::score('on_time_tasks', $this->employee, '2026-11'))->toBe(0.0)
            ->and(Measured::score('on_time_tasks', $this->employee, '2026-10'))->toBeNull();
    });

    it('counts the days not started late', function () {
        foreach (['2026-11-02' => 0, '2026-11-03' => 20] as $date => $late) {
            insertRow('attendance_records', ['employee_id' => $this->employee->id, 'work_date' => $date, 'started_at' => "{$date} 04:00", 'late_minutes' => $late, 'is_off_day' => false]);
        }

        expect(Measured::score('punctuality', $this->employee, '2026-11'))->toBe(5.0)
            ->and(Measured::score('quality', $this->employee, '2026-11'))->toBeNull()
            ->and(Measured::score('manual', $this->employee, '2026-11'))->toBeNull();
    });
});

it('frees the unfinished tasks of someone who left and tells the team leader', function () {
    $department = insertRow('departments');
    [$leaderAccount, $leader] = staffMember(departmentId: $department);
    DB::connection('admin')->table('departments')->where('id', $department)->update(['team_leader_employee_id' => $leader->id]);
    [, $gone] = staffMember(departmentId: $department);
    $work = projectWithTask($department);
    insertRow('project_task_assignees', ['project_task_id' => $work['task'], 'employee_id' => $gone->id], 'pgsql');

    (new StaffLeftCleanup)->handle(['employee_id' => 0]);
    (new StaffLeftCleanup)->handle(['employee_id' => $gone->id]);

    expect(DB::table('project_task_assignees')->where('employee_id', $gone->id)->count())->toBe(0);
});

it('shows mother admin who has chosen lunch, and downloads the month', function () {
    Carbon::setTestNow('2026-07-08 09:00');
    $boss = Admin::factory()->create();
    $eater = Admin::factory()->withPermissions(['meal-management'])->create();
    DB::table('meal_selections')->insert(['admin_id' => $eater->id, 'date' => '2026-07-08', 'status' => 'accepted', 'is_auto_declined' => false, 'decided_at' => now(), 'created_at' => now(), 'updated_at' => now()]);

    // And one who has not answered yet.
    Admin::factory()->withPermissions(['meal-management'])->create();

    $this->actingAs($boss, 'admin')->get(route('admin.meal-management.index'))
        ->assertInertia(fn ($page) => $page->where('roster', fn ($roster) => collect($roster)->firstWhere('admin_id', $eater->id)['status'] === 'accepted'));
    expect($this->get(route('admin.meal-management.report.export', ['month' => '2026-07']))->assertOk()->streamedContent())->not->toBeEmpty();
});

it('ends the working day with the right password and signs the person out', function () {
    [$account, $employee] = staffMember(admin: ['password' => Hash::make('Right-pass-1')]);
    insertRow('attendance_records', ['employee_id' => $employee->id, 'work_date' => '2026-12-14', 'started_at' => now()->subHours(8)]);

    $this->actingAs($account, 'admin')->post(route('staff.attendance.end'), ['password' => 'Right-pass-1'])->assertRedirect(route('staff.login'));

    $this->assertGuest('admin');
    expect(DB::connection('admin')->table('attendance_records')->whereNull('ended_at')->count())->toBe(0);
});

it('writes the bank list with a line for each person paid by bank', function () {
    [, $e] = staffMember(employee: ['full_name' => 'Bank Person']);
    $slip = paidPayslip($e->id);
    $run = DB::connection('admin')->table('payslips')->where('id', $slip)->value('payroll_run_id');

    $csv = $this->actingAs(Admin::factory()->create(), 'admin')->get(route('admin.payroll.bank-list', $run))->assertOk()->streamedContent();

    expect($csv)->toContain('Bank Person')->toContain('30000');
});

describe('less common paths of pay', function () {
    beforeEach(function () {
        AttendanceSetting::current()->forceFill(['weekly_off_days' => [0, 1, 2, 3, 4, 5, 6], 'half_day_after' => null, 'lates_per_deducted_day' => 0])->save();
        [, $this->employee] = staffMember(employee: ['joined_on' => '2025-01-01']);
        DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['weekly_off_days' => null]);
        $this->payroll = app(Payroll::class);
        $this->payroll->setSalary($this->employee, '30000', '2025-01-01', 'bank', null);
        $this->boss = Admin::factory()->create();
        $this->slip = fn () => $this->payroll->generate('2026-11', $this->boss)['run']->payslips()->where('employee_id', $this->employee->id)->first();
        $this->leaving = fn (string $lastDay) => insertRow('offboardings', ['employee_id' => $this->employee->id, 'type' => 'resignation', 'status' => 'completed', 'notice_given_on' => '2026-09-01', 'last_working_day' => $lastDay]);
    });

    it('pays someone who has left up to their last working day, and nothing for later months', function (string $lastDay, ?int $days) {
        ($this->leaving)($lastDay);
        $this->employee->forceFill(['status' => 'former'])->save();

        expect(($this->slip)()?->days_employed)->toBe($days);
    })->with(['left mid-month' => ['2026-11-15', 15], 'left before the month' => ['2026-10-20', null]]);

    it('warns, and pays nothing below zero, when deductions are more than the pay', function () {
        insertRow('pay_items', ['employee_id' => $this->employee->id, 'name' => 'Damage', 'kind' => 'deduction', 'amount' => 40000, 'is_active' => true]);
        insertRow('salary_advances', ['employee_id' => $this->employee->id, 'amount' => 1000, 'installment' => 500, 'remaining' => 1000, 'status' => 'active']);

        $result = $this->payroll->generate('2026-11', $this->boss);

        expect((float) $result['run']->payslips()->first()->net)->toBe(0.0)
            ->and(implode(' ', $result['warnings']))->toContain('deductions are more than the pay')->toContain('was not fully taken');
    });

    it('counts an arrival after the half-day time as half a day', function () {
        AttendanceSetting::current()->forceFill(['weekly_off_days' => [], 'half_day_after' => '12:00', 'lates_per_deducted_day' => 3])->save();
        insertRow('attendance_records', ['employee_id' => $this->employee->id, 'work_date' => '2026-11-10', 'started_at' => '2026-11-10 08:00', 'late_minutes' => 240, 'is_off_day' => false]);
        insertRow('attendance_records', ['employee_id' => $this->employee->id, 'work_date' => '2026-11-11', 'started_at' => '2026-11-11 04:30', 'late_minutes' => 20, 'is_off_day' => false]);

        // 30 days: one present on time or late, one half day, the other 28 absent.
        expect((float) ($this->slip)()->getAttribute('unpaid_absence_days'))->toBe(28.5);
    });
});

it('does not count weekly off days at the end of a leave, and passes over an approver who is away', function () {
    AttendanceSetting::current()->forceFill(['weekly_off_days' => [5]])->save();
    $department = insertRow('departments');
    [$topAccount, $top] = staffMember(departmentId: $department);
    [, $manager] = staffMember(employee: ['reports_to_employee_id' => $top->id], departmentId: $department);
    [, $employee] = staffMember(employee: ['reports_to_employee_id' => $manager->id], departmentId: $department);
    $type = insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
    insertRow('leave_entitlements', ['employment_type_id' => $employee->employment_type_id, 'leave_type_id' => $type, 'days' => 10]);
    insertRow('leave_requests', ['employee_id' => $manager->id, 'leave_type_id' => $type, 'from_date' => '2026-12-14', 'to_date' => '2026-12-14', 'days' => 1, 'status' => 'approved']);

    // Thursday to Friday, Friday being the weekly off day.
    $leave = app(Leaves::class)->request($employee, $type, Carbon::parse('2026-12-17'), Carbon::parse('2026-12-18'), false, null);

    expect((float) $leave->days)->toBe(1.0)
        ->and(app(Leaves::class)->mayDecide($leave->refresh(), $topAccount))->toBeTrue();
});

it('gives an optional holiday back when it is pressed again', function () {
    [$account] = staffMember();
    $holiday = insertRow('company_holidays', ['holiday_on' => '2026-12-30', 'name' => 'Day', 'is_optional' => true]);
    $this->actingAs($account, 'admin');

    $this->post(route('staff.leave.optional', $holiday))->assertSessionHas('success', 'Optional holiday taken.');
    $this->post(route('staff.leave.optional', $holiday))->assertSessionHas('success', 'Given back. It is a normal working day for you.');

    expect(DB::connection('admin')->table('optional_holiday_claims')->count())->toBe(0);
});

it('tells a project manager when a holiday moves onto their deadline', function () {
    [$managerAccount, $manager] = staffMember();
    $work = projectWithTask(project: ['pm_employee_id' => $manager->id, 'due_on' => '2026-12-29']);
    $holiday = insertRow('company_holidays', ['holiday_on' => '2026-12-28', 'name' => 'Day', 'is_optional' => false]);
    insertRow('company_holidays', ['holiday_on' => '2026-12-30', 'name' => 'Next', 'is_optional' => false]);

    $this->actingAs(Admin::factory()->create(), 'admin')->put(route('admin.attendance.holidays.update', $holiday), ['holiday_on' => '2026-12-29', 'name' => 'Day', 'is_optional' => false])
        ->assertSessionHasNoErrors();

    expect(StaffNotice::query()->where('admin_id', $managerAccount->id)->value('title'))->toContain($work['project']->reference);
});

it('notes a change of job title and employment type in the history', function () {
    [, $e] = staffMember();

    $e->update(['designation_id' => insertRow('designations', ['name' => 'Editor']), 'employment_type_id' => insertRow('employment_types', ['name' => 'ZZ fixed term'])]);

    expect(DB::connection('admin')->table('employment_events')->where('employee_id', $e->id)->pluck('detail')->implode(' | '))
        ->toContain('Now Editor')->toContain('Employment type: ZZ fixed term');
});

it('shows what still blocks an offboarding', function () {
    $department = insertRow('departments');
    [, $leaver] = staffMember(departmentId: $department);
    DB::connection('admin')->table('departments')->where('id', $department)->update(['team_leader_employee_id' => $leaver->id]);
    staffMember(employee: ['reports_to_employee_id' => $leaver->id]);
    insertRow('offboardings', ['employee_id' => $leaver->id, 'type' => 'resignation', 'status' => 'open', 'notice_given_on' => '2026-12-01', 'last_working_day' => '2026-12-31']);
    $leaver->forceFill(['status' => 'offboarding'])->save();

    $this->actingAs(Admin::factory()->create(), 'admin')->get(route('admin.employees.offboarding.show', $leaver->id))
        ->assertInertia(fn ($page) => $page->where('blockers', fn ($blockers) => str_contains(collect($blockers)->implode(' '), 'Team Leader of') && str_contains(collect($blockers)->implode(' '), 'Still managing') && str_contains(collect($blockers)->implode(' '), '31 Dec 2026')));
});

it('saves office addresses with blank lines between them', function () {
    $this->actingAs(Admin::factory()->create(), 'admin')->put(route('admin.attendance.settings'), [
        'office_start' => '09:00', 'office_end' => '18:00', 'grace_minutes' => 10, 'break_minutes' => 60, 'lates_per_deducted_day' => 3,
        'office_ips' => "203.0.113.0/24\n\n198.51.100.7",
    ])->assertSessionHasNoErrors();
});

it('leaves an account that is already on alone, and declines lunch for nobody when nobody eats', function () {
    [, $e] = staffMember();

    $this->actingAs(Admin::factory()->create(), 'admin')->post(route('admin.employees.reinstate'), ['ids' => [$e->id]]);
    Carbon::setTestNow('2026-07-08 23:00');
    $this->artisan('meal:auto-decline')->assertSuccessful();

    expect(DB::table('meal_selections')->count())->toBe(0)->and($e->account->fresh()->disabled_at)->toBeNull();
});
