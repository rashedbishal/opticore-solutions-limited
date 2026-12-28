<?php

use App\Http\Middleware\GuardStaffSession;
use App\Models\Admin;
use App\Models\AttendanceRequest;
use App\Models\CompanyHoliday;
use App\Models\StaffNotice;
use App\Support\Attendance\AttendanceRequests;
use App\Support\Leave\Leaves;
use Illuminate\Database\QueryException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rules\Password;

/*
 * The office rules of People & structure: nobody changes their own pay, a Super Admin may settle an attendance request
 * alone, a paid month's holiday stays, long lists are paged, and the leave screens cost the same however much waits.
 */

beforeEach(function () {
    Carbon::setTestNow('2026-12-14 10:00');
    Mail::fake();
});

afterEach(fn () => Carbon::setTestNow());

function mother(): Admin
{
    return Admin::factory()->create(['is_super_admin' => true]);
}

it('lets nobody but the mother admin change their own pay', function (string $action) {
    [$account, $me] = staffMember(admin: ['module_permissions' => ['payroll']]);
    $item = insertRow('pay_items', ['employee_id' => $me->id, 'name' => 'Phone', 'kind' => 'allowance', 'amount' => 10, 'is_active' => true]);
    $advance = insertRow('salary_advances', ['employee_id' => $me->id, 'amount' => 100, 'installment' => 10, 'remaining' => 100, 'status' => 'active']);
    $run = insertRow('payroll_runs', ['period' => '2026-11', 'status' => 'draft']);
    $slip = insertRow('payslips', ['employee_id' => $me->id, 'payroll_run_id' => $run, 'lines' => '[]', 'gross' => 1, 'net' => 1, 'days_in_month' => 30, 'days_employed' => 30, 'pay_method' => 'bank']);

    [$method, $url, $body] = match ($action) {
        'salary' => ['post', route('admin.payroll.salary', $me->id), ['gross' => 99000, 'effective_from' => '2026-12-01', 'pay_method' => 'bank']],
        'bank' => ['put', route('admin.payroll.bank', $me->id), ['bank_name' => 'Mine', 'bank_account_number' => '1']],
        'item' => ['post', route('admin.payroll.items.store'), ['employee_id' => $me->id, 'name' => 'Extra', 'kind' => 'allowance', 'amount' => 500]],
        'toggle' => ['post', route('admin.payroll.items.toggle', $item), []],
        'advance' => ['post', route('admin.payroll.advances.store'), ['employee_id' => $me->id, 'amount' => 100, 'installment' => 10]],
        'stop' => ['post', route('admin.payroll.advances.stop', $advance), []],
        'adjust' => ['post', route('admin.payroll.adjust', [$run, $slip]), ['amount' => 500, 'reason' => 'x']],
    };
    $snapshot = fn (): string => json_encode([
        DB::connection('admin')->table('salaries')->where('employee_id', $me->id)->count(),
        DB::connection('admin')->table('pay_items')->where('employee_id', $me->id)->get(['name', 'is_active']),
        DB::connection('admin')->table('salary_advances')->where('employee_id', $me->id)->get(['status']),
        DB::connection('admin')->table('payroll_adjustments')->where('employee_id', $me->id)->count(),
        DB::connection('admin')->table('employees')->where('id', $me->id)->value('bank_name'),
    ]);
    $before = $snapshot();

    $this->withoutMiddleware(GuardStaffSession::class)
        ->actingAs($account, 'admin')->{$method}($url, $body)
        ->assertSessionHas('error', fn (string $message): bool => str_contains($message, 'your own pay'));

    expect($snapshot())->toBe($before);
})->with(['salary', 'bank', 'item', 'toggle', 'advance', 'stop', 'adjust']);

it('still lets the mother admin, and another payroll person, set a salary', function (bool $isMother) {
    [$account, $me] = staffMember();
    $by = $isMother ? $account : Admin::factory()->withPermissions(['payroll'])->create();

    if ($isMother) {
        $account->forceFill(['is_super_admin' => true])->save();
    }

    $this->actingAs($by, 'admin')->post(route('admin.payroll.salary', $me->id), ['gross' => 50000, 'effective_from' => '2026-12-01', 'pay_method' => 'bank'])
        ->assertSessionHas('success');
})->with(['their own, as mother admin' => true, "someone else's" => false]);

describe('attendance requests and the Super Admin', function () {
    beforeEach(function () {
        $this->requests = app(AttendanceRequests::class);
        $this->department = insertRow('departments');
        [$this->leader, $leader] = staffMember(departmentId: $this->department);
        DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $leader->id]);
        [$this->account, $this->employee] = staffMember(departmentId: $this->department);
        $this->hr = Admin::factory()->withPermissions(['attendance'])->create();
        $this->super = Admin::factory()->fullAccess()->create();
        $this->ask = fn (): AttendanceRequest => $this->requests->submit($this->employee, 'correction', '2026-12-10', '10:00', '18:00', 'Forgot to sign in')->refresh();
        $this->alerts = fn (Admin $a): int => StaffNotice::query()->where('admin_id', $a->id)->where('url', 'like', '%request=%')->count();
    });

    it('puts a new request in front of the team leader and the Super Admin at once', function () {
        $request = ($this->ask)();

        expect(($this->alerts)($this->leader))->toBe(1)
            ->and(($this->alerts)($this->super))->toBe(1)
            ->and(($this->alerts)($this->hr))->toBe(0)
            ->and($this->requests->mayDecide($request, $this->super))->toBeTrue();
    });

    it('is settled by the Super Admin alone, and nobody else is asked afterwards', function (bool $approve) {
        $request = ($this->ask)();

        $done = $this->requests->decide($request, $approve, null, $this->super);

        expect($done->status)->toBe($approve ? 'approved' : 'rejected')
            ->and($this->requests->mayDecide($done, $this->leader))->toBeFalse()
            ->and($this->requests->mayDecide($done, $this->hr))->toBeFalse()
            ->and(($this->alerts)($this->leader) + ($this->alerts)($this->super))->toBe(0);
    })->with(['approved' => true, 'refused' => false]);

    it('goes from the team leader to HR, and leaves the Super Admin once both said yes', function () {
        $request = ($this->ask)();

        $request = $this->requests->decide($request, true, null, $this->leader);
        expect($request->status)->toBe('pending')
            ->and(($this->alerts)($this->leader))->toBe(0)
            ->and(($this->alerts)($this->hr))->toBe(1)
            ->and(($this->alerts)($this->super))->toBe(1);

        $request = $this->requests->decide($request, true, null, $this->hr);
        expect($request->status)->toBe('approved')
            ->and($this->requests->mayDecide($request, $this->super))->toBeFalse()
            ->and(($this->alerts)($this->super) + ($this->alerts)($this->hr))->toBe(0);
    });

    it("leaves a Super Admin's own request to the mother admin", function () {
        $mother = mother();
        $this->super = Admin::factory()->fullAccess()->create();
        $other = Admin::factory()->fullAccess()->create();
        $this->employee->forceFill(['admin_id' => $this->super->id])->save();
        $request = ($this->ask)();

        expect($this->requests->mayDecide($request, $this->super))->toBeFalse()
            ->and($this->requests->mayDecide($request, $other))->toBeFalse()
            ->and($this->requests->mayDecide($request, $mother))->toBeTrue();
    });
});

it('costs the same number of queries however many leave requests are waiting', function (string $route, bool $staff) {
    $department = insertRow('departments');
    [$managerAccount, $manager] = staffMember(departmentId: $department);
    $type = insertRow('leave_types', ['name' => 'Casual', 'is_active' => true]);
    $viewer = $staff ? $managerAccount : mother();
    $ask = function () use ($manager, $department, $type): void {
        [, $e] = staffMember(employee: ['reports_to_employee_id' => $manager->id], departmentId: $department);
        insertRow('leave_entitlements', ['employment_type_id' => $e->employment_type_id, 'leave_type_id' => $type, 'days' => 10]);
        app(Leaves::class)->request($e, $type, Carbon::now()->addDays(2), Carbon::now()->addDays(2), false, null);
    };
    $count = function () use ($viewer, $route): int {
        DB::connection('admin')->enableQueryLog();
        DB::connection('admin')->flushQueryLog();
        $this->actingAs($viewer->fresh(), 'admin')->get(route($route))->assertOk();

        return count(DB::connection('admin')->getQueryLog());
    };

    $ask();
    $ask();
    $count();
    $few = $count();

    foreach (range(1, 8) as $i) {
        $ask();
    }

    expect($count())->toBeLessThanOrEqual($few);
})->with(['staff portal' => ['staff.leave', true], 'CMS' => ['admin.attendance.leave.index', false]]);

it('keeps a holiday once that month has been paid, and removes it before', function (string $runStatus, bool $removed) {
    insertRow('payroll_runs', ['period' => '2026-11', 'status' => $runStatus]);
    $holiday = insertRow('company_holidays', ['holiday_on' => '2026-11-10', 'name' => 'Day', 'is_optional' => false]);

    $this->actingAs(mother(), 'admin')->delete(route('admin.attendance.holidays.destroy', $holiday));

    expect(CompanyHoliday::query()->whereKey($holiday)->exists())->toBe(! $removed);
})->with(['draft payroll' => ['draft', true], 'paid payroll' => ['paid', false], 'approved payroll' => ['approved', false]]);

it('finds an employee by phone number', function () {
    [, $e] = staffMember(employee: ['phone' => '01799-123456']);

    $this->actingAs(mother(), 'admin')->get(route('admin.employees.index', ['q' => '123456']))
        ->assertInertia(fn ($page) => $page->has('employees', 1)->where('employees.0.id', $e->id));
});

it('pages the staff documents and the warnings instead of cutting them off', function (string $route, string $table, array $row, string $prop) {
    [, $e] = staffMember();

    foreach (range(1, 27) as $i) {
        insertRow($table, ['employee_id' => $e->id] + $row);
    }

    $this->actingAs(mother(), 'admin')->get(route($route))->assertInertia(fn ($page) => $page->has($prop, 25)->where('paging.total', 27));
    $this->actingAs(mother(), 'admin')->get(route($route, ['page' => 2]))->assertInertia(fn ($page) => $page->has($prop, 2));
})->with([
    'documents' => ['admin.employees.documents.index', 'employee_documents', ['title' => 'T', 'file_path' => 'a/b', 'original_name' => 'b'], 'documents'],
    'warnings' => ['admin.employees.discipline.index', 'disciplinary_records', ['kind' => 'warning', 'subject' => 's', 'details' => 'd', 'issued_on' => '2026-12-01'], 'records'],
]);

it('holds staff passwords to the shared password rule', function () {
    $previous = Password::$defaultCallback;
    Password::defaults(fn () => Password::min(14));

    try {
        $this->actingAs(mother(), 'admin')->post(route('admin.users.store'), ['name' => 'A', 'email' => 'a@b.test', 'password' => 'short-pass', 'password_confirmation' => 'short-pass'])
            ->assertSessionHasErrors('password');
    } finally {
        Password::$defaultCallback = $previous;
    }
});

it('will not let the database remove an employee with their account', function () {
    [$account] = staffMember();

    DB::connection('admin')->table('admins')->where('id', $account->id)->delete();
})->throws(QueryException::class);
