<?php

use App\Mail\OrderFlowMail;
use App\Models\Admin;
use App\Models\StaffNotice;
use App\Support\Orders\OrderNotifications;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    $this->notifications = app(OrderNotifications::class);
});

it('calls security, waiting-approval and payroll alerts always instant', function (string $subject) {
    expect(OrderNotifications::alwaysInstant($subject))->toBeTrue();
})->with([
    'Your payslip for 2026-11 is ready',
    'Payroll for 2026-11 is not paid yet',
    'Still waiting for your approval',
    'Sadia needs your approval',
    'An approval is waiting',
    'New sign-in to your account',
    'Your password was changed',
    'A new device signed in',
]);

it('does not call ordinary alerts instant', function (string $subject) {
    expect(OrderNotifications::alwaysInstant($subject))->toBeFalse();
})->with(['Task due soon: Edit reel', 'Quotation sent', 'Meeting tomorrow', 'Sub-project approved']);

it('holds an ordinary alert for the daily summary for someone who chose it', function () {
    $admin = Admin::factory()->create(['email_digest' => true]);

    $this->notifications->toStaff($admin, 'Task due soon: Edit reel', 'Soon', ['x'], 'Open', 'https://example.test');

    expect(StaffNotice::query()->where('admin_id', $admin->getKey())->value('held_for_digest'))->toBeTrue();
    Mail::assertNothingQueued();
});

it('still sends a payroll alert at once to someone on the daily summary', function () {
    $admin = Admin::factory()->create(['email_digest' => true]);

    $this->notifications->toStaff($admin, 'Your payslip for 2026-11 is ready', 'Payslip', ['x'], 'Open', 'https://example.test');

    expect(StaffNotice::query()->where('admin_id', $admin->getKey())->value('held_for_digest'))->toBeFalse();
    Mail::assertQueued(OrderFlowMail::class, 1);
});

it('still sends an approval waiting for them at once', function () {
    $admin = Admin::factory()->create(['email_digest' => true]);

    $this->notifications->toStaff($admin, 'Still waiting for your approval', 'Waiting', ['x'], 'Open', 'https://example.test');

    Mail::assertQueued(OrderFlowMail::class, 1);
});

it('emails an ordinary alert at once to someone who did not choose the summary', function () {
    $admin = Admin::factory()->create(['email_digest' => false]);

    $this->notifications->toStaff($admin, 'Task due soon: Edit reel', 'Soon', ['x'], 'Open', 'https://example.test');

    Mail::assertQueued(OrderFlowMail::class, 1);
});

describe('presence', function () {
    beforeEach(function () {
        [, $this->employee] = staffMember(employee: ['last_seen_at' => now()]);
        $this->record = insertRow('attendance_records', ['employee_id' => $this->employee->id, 'work_date' => now()->toDateString(), 'started_at' => now()->subHours(2), 'ended_at' => null]);
    });

    it('shows online when working and not on a break', function () {
        expect($this->employee->fresh()->presence())->toBe('online');
    });

    it('shows on break while a break from the attendance clock is running', function () {
        insertRow('attendance_breaks', ['attendance_record_id' => $this->record, 'started_at' => now()->subMinutes(10), 'ended_at' => null]);

        expect($this->employee->fresh()->presence())->toBe('on break');
    });

    it('goes back to online when the break ends', function () {
        insertRow('attendance_breaks', ['attendance_record_id' => $this->record, 'started_at' => now()->subMinutes(30), 'ended_at' => now()->subMinutes(5)]);

        expect($this->employee->fresh()->presence())->toBe('online');
    });

    it('does not call the person on a break once the day has ended', function () {
        insertRow('attendance_breaks', ['attendance_record_id' => $this->record, 'started_at' => now()->subMinutes(10), 'ended_at' => null]);
        DB::connection('admin')->table('attendance_records')->where('id', $this->record)->update(['ended_at' => now()]);

        expect($this->employee->fresh()->presence())->toBe('online');
    });

    it('keeps the person\'s own choice of busy over a break', function () {
        insertRow('attendance_breaks', ['attendance_record_id' => $this->record, 'started_at' => now()->subMinutes(10), 'ended_at' => null]);
        DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['presence_override' => 'busy']);

        expect($this->employee->fresh()->presence())->toBe('busy');
    });

    it('shows offline for someone not seen for a while, break or not', function () {
        insertRow('attendance_breaks', ['attendance_record_id' => $this->record, 'started_at' => now()->subMinutes(10), 'ended_at' => null]);
        DB::connection('admin')->table('employees')->where('id', $this->employee->id)->update(['last_seen_at' => now()->subMinutes(30)]);

        expect($this->employee->fresh()->presence())->toBe('offline');
    });
});
