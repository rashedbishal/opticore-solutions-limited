<?php

use App\Http\Middleware\ViewAsEmployee;
use App\Models\Admin;
use App\Models\MealHoliday;
use App\Models\MealItem;
use App\Models\MealSetting;
use App\Support\MealClock;
use App\Support\Orders\OrderNotifications;
use App\Support\Payroll\Payroll;
use App\Support\Staff\HrReminders;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;

/*
 * The operations of People & structure that no other test carried out successfully (found by recording
 * every route the whole suite calls), and the section's scheduled commands.
 */

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 10:00'));
    Mail::fake();
    $this->mother = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
});

afterEach(fn () => Carbon::setTestNow());

it('asks to reopen a paid month, leaving it paid until someone agrees', function () {
    [, $employee] = staffMember(employee: ['joined_on' => '2025-01-01']);
    insertRow('salaries', ['employee_id' => $employee->id, 'gross' => 30000, 'effective_from' => '2025-01-01', 'pay_method' => 'bank']);
    $payroll = app(Payroll::class);
    $run = $payroll->generate('2026-11', $this->mother)['run'];
    $run->update(['status' => 'approved']);
    $payroll->markPaid($run);

    $this->actingAs($this->mother, 'admin')->post("/admin/payroll/runs/{$run->id}/reopen", ['reason' => 'Wrong bonus'])
        ->assertRedirect()->assertSessionHasNoErrors();

    expect($run->fresh()->status)->toBe('paid')->and($payroll->pendingReopen($run->fresh()))->not->toBeNull();
});

it('lets a Super Admin view the portal as an employee', function () {
    [$account, $employee] = staffMember();

    $this->actingAs($this->mother, 'admin')->post("/admin/employees/{$employee->id}/view-as")
        ->assertRedirect(route('staff.home'))->assertSessionHas(ViewAsEmployee::KEY, $account->getKey());
});

it('saves the meal item of the day and the meal times', function () {
    $this->actingAs($this->mother, 'admin')->put('/admin/meal-management/item', ['item_name' => 'Chicken biryani'])
        ->assertRedirect()->assertSessionHasNoErrors();
    $this->put('/admin/meal-management/settings', ['accept_start_time' => '08:00', 'lock_time' => '10:30', 'weekly_holiday_day' => 5])
        ->assertRedirect()->assertSessionHasNoErrors();

    expect(MealItem::forDate(MealClock::today())?->item_name)->toBe('Chicken biryani')
        ->and(substr((string) MealSetting::current()->lock_time, 0, 5))->toBe('10:30');
});

it('adds a meal holiday and removes it again', function () {
    $this->actingAs($this->mother, 'admin')->post('/admin/meal-management/holidays', ['start_date' => '2026-12-20', 'end_date' => '2026-12-21', 'note' => 'Retreat'])
        ->assertRedirect()->assertSessionHasNoErrors();
    $holiday = MealHoliday::firstOrFail();

    $this->delete("/admin/meal-management/holidays/{$holiday->id}")->assertRedirect();

    expect(MealHoliday::count())->toBe(0);
});

it('runs the close-days command', function () {
    $this->artisan('attendance:close-days')->expectsOutput('Closed 0 working day(s).')->assertSuccessful();
});

it('runs the HR reminders command', function () {
    $this->mock(HrReminders::class)->shouldReceive('run')->once()->andReturn(3);

    $this->artisan('hr:send-reminders')->expectsOutput('Sent 3 HR reminder(s).')->assertSuccessful();
});

it('reminds payroll staff only while last month is unpaid', function () {
    // (one reminder in all: the second run, after the month is paid, sends nothing)
    $this->mock(OrderNotifications::class)->shouldReceive('toStaff')->once();

    $this->artisan('payroll:remind')->assertSuccessful();
    insertRow('payroll_runs', ['period' => '2026-11', 'status' => 'paid']);
    $this->artisan('payroll:remind')->assertSuccessful();
});
