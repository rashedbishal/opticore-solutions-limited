<?php

use App\Models\Admin;
use App\Models\Employee;
use App\Models\StaffNotice;
use App\Support\Staff\HrReminders;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 09:00'));
    Mail::fake();
    $this->reminders = app(HrReminders::class);
    $this->hr = Admin::factory()->withPermissions(['employees'])->create();
    $this->outsider = Admin::factory()->withPermissions(['blogs'])->create();
});

afterEach(fn () => Carbon::setTestNow());

function endsIn(int $days, string $column, array $employee = []): Employee
{
    [, $e] = staffMember(employee: [$column => now()->addDays($days)->toDateString()] + $employee);

    return $e;
}

it('reminds HR sixty, thirty and fifteen days before a contract ends', function (int $days) {
    $e = endsIn($days, 'contract_ends_on');

    expect($this->reminders->run())->toBe(1)
        ->and(StaffNotice::query()->where('admin_id', $this->hr->getKey())->value('title'))->toContain($e->full_name)->toContain("in {$days} days");
})->with([60, 30, 15]);

it('reminds HR fifteen and seven days before probation ends', function (int $days) {
    endsIn($days, 'probation_ends_on');

    expect($this->reminders->run())->toBe(1)->and(StaffNotice::query()->where('admin_id', $this->hr->getKey())->value('title'))->toContain('Probation ending');
})->with([15, 7]);

it('says nothing on other days', function (int $days) {
    endsIn($days, 'contract_ends_on');
    endsIn($days, 'probation_ends_on');

    expect($this->reminders->run())->toBe(0);
})->with([61, 45, 20, 14, 10, 1]);

it('sends each reminder once, even if it runs again the same day', function () {
    endsIn(30, 'contract_ends_on');

    $this->reminders->run();

    expect($this->reminders->run())->toBe(0)->and(StaffNotice::query()->where('admin_id', $this->hr->getKey())->count())->toBe(1);
});

it('tells only staff who handle employees', function () {
    endsIn(30, 'contract_ends_on');

    $this->reminders->run();

    expect(StaffNotice::query()->where('admin_id', $this->outsider->getKey())->count())->toBe(0);
});

it('tells every HR person', function () {
    $second = Admin::factory()->withPermissions(['employees'])->create();
    endsIn(30, 'contract_ends_on');

    expect($this->reminders->run())->toBe(2)->and(StaffNotice::query()->where('admin_id', $second->getKey())->count())->toBe(1);
});

it('leaves out someone who has left or is already leaving', function () {
    endsIn(30, 'contract_ends_on', ['status' => 'former']);
    endsIn(30, 'contract_ends_on', ['status' => 'offboarding']);

    expect($this->reminders->run())->toBe(0);
});

it('gives each of the three contract stages its own reminder for the same person', function () {
    $e = endsIn(60, 'contract_ends_on');
    $this->reminders->run();

    Carbon::setTestNow(Carbon::parse('2027-01-13 09:00'));
    DB::connection('admin')->table('employees')->where('id', $e->id)->update(['contract_ends_on' => '2027-02-12']);

    expect($this->reminders->run())->toBe(1);
});
