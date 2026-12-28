<?php

use App\Models\Admin;
use App\Models\AttendanceSetting;
use App\Models\Department;
use App\Models\MealCancellation;
use App\Models\MealHoliday;
use App\Models\OffboardingTemplate;
use App\Support\Attendance\AttendanceClock;
use App\Support\Leave\Leaves;
use App\Support\Staff\HrReminders;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

/** Problems found by using the People & Structure screens in a real browser. */
it('lets a Super Admin approve or reject leave that has no manager, from the Leave screen', function () {
    [, $employee] = staffMember([], ['joined_on' => '2025-01-01']);
    $type = (int) insertRow('leave_types', ['name' => 'Annual', 'is_active' => true]);
    DB::connection('admin')->table('leave_entitlements')->insert(['employment_type_id' => $employee->employment_type_id, 'leave_type_id' => $type, 'days' => 10, 'created_at' => now(), 'updated_at' => now()]);
    $day = Carbon::parse(now()->addDays(20)->toDateString());

    while (in_array($day->dayOfWeek, [0, 5, 6], true)) {
        $day = $day->copy()->addDay();
    }

    $leave = app(Leaves::class)->request($employee->fresh(), $type, $day->copy(), $day->copy(), false, 'x');
    $super = Admin::factory()->create(['full_access' => true, 'is_super_admin' => false]);

    $this->actingAs($super, 'admin')->get('/admin/attendance/leave')->assertInertia(fn ($page) => $page->where('requests.0.status', 'pending')->where('requests.0.can_decide', true));
    $this->actingAs($super, 'admin')->post("/admin/attendance/leave/{$leave->id}/decision", ['approve' => true])->assertRedirect();

    expect($leave->fresh()->status)->toBe('approved');
});

it('does not offer a decision on pending leave to someone who may not decide it', function () {
    [, $employee] = staffMember([], ['joined_on' => '2025-01-01']);
    $type = insertRow('leave_types', ['name' => 'Annual', 'is_active' => true]);
    insertRow('leave_requests', ['employee_id' => $employee->id, 'leave_type_id' => $type, 'from_date' => '2027-02-01', 'to_date' => '2027-02-01', 'days' => '1', 'status' => 'pending']);
    $hr = Admin::factory()->withPermissions(['attendance'])->create();

    $this->actingAs($hr, 'admin')->get('/admin/attendance/leave')->assertInertia(fn ($page) => $page->where('requests.0.can_decide', false));
});

it('shows the leave unit and hour step as the choices the screen knows', function () {
    $hr = Admin::factory()->withPermissions(['attendance'])->create();
    AttendanceSetting::current()->update(['leave_min_unit' => '0.5', 'leave_hour_step' => '1.0']);

    $this->actingAs($hr, 'admin')->get('/admin/attendance/leave')->assertInertia(fn ($page) => $page->where('min_unit', '0.5')->where('hour_step', '1'));
});

it('refuses to save "own off days" with no day ticked, and treats an empty list as the company\'s days', function () {
    $hr = Admin::factory()->withPermissions(['employees'])->create();
    [, $employee] = staffMember();
    AttendanceSetting::current()->update(['weekly_off_days' => [5]]);

    $this->actingAs($hr, 'admin')->put("/admin/employees/{$employee->id}/off-days", ['own' => true, 'days' => []])->assertSessionHasErrors('days');
    expect($employee->fresh()->weekly_off_days)->toBeNull();

    // (old data: an empty list was saved before; it must not mean "no weekly off day")
    DB::connection('admin')->table('employees')->where('id', $employee->id)->update(['weekly_off_days' => '[]']);
    expect($employee->fresh()->offDays())->toBe([5]);
});

it('tells the employee screen who may use View as', function () {
    $hr = Admin::factory()->withPermissions(['employees'])->create();
    [, $employee] = staffMember();

    $this->actingAs($hr, 'admin')->get("/admin/employees/{$employee->id}/edit")->assertInertia(fn ($page) => $page->where('can.view_as', false));
});

it('will not make a suspended person a Team Leader, and does not list them as a choice', function () {
    $hr = Admin::factory()->withPermissions(['employees'])->create();
    [$account, $employee] = staffMember();
    $account->forceFill(['disabled_at' => now()])->save();

    $this->actingAs($hr, 'admin')->put("/admin/employee-setup/departments/{$employee->department_id}", ['name' => Department::find($employee->department_id)->name, 'is_active' => true, 'team_leader_employee_id' => $employee->id])->assertSessionHasErrors('team_leader');
    expect(Department::find($employee->department_id)->team_leader_employee_id)->toBeNull();

    $page = $this->actingAs($hr, 'admin')->get('/admin/employee-setup')->viewData('page')['props'];
    expect(collect($page['departments'])->flatMap(fn ($d) => $d['candidates'])->pluck('id')->all())->not->toContain($employee->id);
});

it('shows the lunch holidays as plain dates, and lists cancelled days so one can be taken back', function () {
    Carbon::setTestNow(Carbon::parse('2026-07-08 09:00:00', 'Asia/Dhaka'));
    $mother = Admin::factory()->create();
    MealHoliday::create(['start_date' => '2026-07-20', 'end_date' => '2026-07-22', 'note' => 'Eid', 'created_by_admin_id' => $mother->id]);
    $cancelled = MealCancellation::create(['date' => '2026-07-15', 'note' => 'Party', 'cancelled_by_admin_id' => $mother->id]);

    $page = $this->actingAs($mother, 'admin')->get('/admin/meal-management')->viewData('page')['props'];

    expect($page['holidays'][0]['start_date'])->toBe('2026-07-20')->and($page['holidays'][0]['end_date'])->toBe('2026-07-22')
        ->and($page['cancellations'][0]['date'])->toBe('2026-07-15');

    $this->actingAs($mother, 'admin')->delete("/admin/meal-management/cancellations/{$cancelled->id}")->assertRedirect();
    expect(MealCancellation::count())->toBe(0);
    Carbon::setTestNow();
});

it('words the duplicate holiday date plainly', function () {
    $hr = Admin::factory()->withPermissions(['attendance'])->create();
    DB::connection('admin')->table('company_holidays')->insert(['holiday_on' => '2027-03-26', 'name' => 'Independence Day', 'is_optional' => false, 'created_at' => now(), 'updated_at' => now()]);

    $this->actingAs($hr, 'admin')->post('/admin/attendance/holidays', ['holiday_on' => '2027-03-26', 'name' => 'Again'])->assertSessionHasErrors(['holiday_on' => 'There is already a holiday on that date.']);
});

it('adds a leaving checklist step when its text is sent as the title the server asks for', function () {
    $hr = Admin::factory()->withPermissions(['employees'])->create();

    $this->actingAs($hr, 'admin')->post('/admin/employee-setup/checklist', ['name' => 'Return parking card'])->assertSessionHasErrors('title');
    $this->actingAs($hr, 'admin')->post('/admin/employee-setup/checklist', ['title' => 'Return parking card'])->assertSessionHasNoErrors();

    expect(OffboardingTemplate::where('title', 'Return parking card')->exists())->toBeTrue();
});

it('does not crash the staff evaluations page on a published result that has no publish time', function () {
    [$account, $employee] = staffMember();
    insertRow('evaluations', ['employee_id' => $employee->id, 'period' => '2026-11', 'status' => 'published', 'total_score' => 7.5]);

    $this->actingAs($account, 'admin')->get('/staff/evaluations')->assertOk()->assertInertia(fn ($page) => $page->where('results.0.can_appeal', false));
});

it('closes forgotten working days for everyone, asking for the office end time once per date', function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 20:00', 'Asia/Dhaka'));
    [, $a] = staffMember();
    [, $b] = staffMember();

    foreach ([$a, $b] as $e) {
        insertRow('attendance_records', ['employee_id' => $e->id, 'work_date' => '2026-12-13', 'started_at' => '2026-12-13 03:00:00', 'start_source' => 'web', 'is_off_day' => false]);
    }

    expect(app(AttendanceClock::class)->closeForgotten())->toBe(2);
    expect(DB::connection('admin')->table('attendance_records')->whereNull('ended_at')->count())->toBe(0);
    Carbon::setTestNow();
});

it('finds the people to remind without asking for permissions one person at a time', function () {
    Mail::fake();
    Admin::factory()->withPermissions(['employees'])->create();
    staffMember(employee: ['contract_ends_on' => now()->addDays(30)->toDateString()]);
    $permissionReads = function (): int {
        DB::connection('admin')->table('hr_reminder_log')->delete();
        DB::connection('admin')->flushQueryLog();
        DB::connection('admin')->enableQueryLog();
        app(HrReminders::class)->run();
        $reads = collect(DB::connection('admin')->getQueryLog())->filter(fn (array $q): bool => str_contains($q['query'], 'permissions'))->count();
        DB::connection('admin')->disableQueryLog();

        return $reads;
    };

    $few = $permissionReads();
    Admin::factory()->count(8)->regular()->create();

    expect($permissionReads())->toBeLessThanOrEqual($few);
});
