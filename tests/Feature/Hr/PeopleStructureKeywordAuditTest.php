<?php

use App\Models\Admin;
use App\Models\DocumentTemplate;
use App\Models\JobApplication;
use App\Notifications\StaffAlertPush;
use App\Support\Attendance\AttendanceClock;
use App\Support\Security\PublicHost;
use App\Support\Staff\HrReminders;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Spatie\LaravelPdf\Facades\Pdf;

/** Name look-ups answer with these addresses, so no test depends on real DNS. */
function fakeDns(array $addresses): void
{
    app()->instance(PublicHost::class, new class($addresses) extends PublicHost
    {
        public function __construct(private readonly array $addresses) {}

        protected function resolve(string $host): array
        {
            return $this->addresses;
        }
    });
}

it('deletes every old job application when there are more than one batch of them', function () {
    Storage::fake('local');
    $old = now()->subYears(2);

    JobApplication::query()->insert(collect(range(1, 2100))->map(fn (int $i): array => [
        'name' => "Person {$i}", 'email' => "p{$i}@example.com", 'phone' => '1', 'role' => 'Editor',
        'resume_path' => "resumes/{$i}.pdf", 'resume_original_name' => 'cv.pdf', 'created_at' => $old, 'updated_at' => $old,
    ])->all());

    $this->artisan('careers:prune-applications', ['--months' => 12])->assertSuccessful();

    expect(JobApplication::query()->count())->toBe(0);
});

it('lets someone serving notice keep using the staff API', function (string $status, int $code) {
    [$account, $employee] = staffMember();
    $employee->update(['status' => $status]);
    $token = $account->createToken('phone')->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/staff/me')->assertStatus($code);
})->with([['offboarding', 200], ['former', 403]]);

it('signs out staff API tokens when the password changes, but not the calling app', function () {
    $admin = Admin::factory()->regular()->create();
    $admin->createToken('phone');
    $admin->createToken('Calling app', ['calling-app']);

    $admin->update(['password' => 'Another-Secret-123!']);

    expect($admin->tokens()->pluck('name')->all())->toBe(['Calling app']);
});

it('makes a token when the device name is left empty', function () {
    [$account, $employee] = staffMember();

    $this->actingAs($account, 'admin')->post(route('staff.api-token'), ['device' => ''])
        ->assertSessionHas('success');
});

it('refuses a notification address inside our own network', function (string $endpoint) {
    [$account, $employee] = staffMember();

    $this->actingAs($account, 'admin')->postJson(route('staff.alerts.push'), ['endpoint' => $endpoint, 'keys' => ['p256dh' => 'a', 'auth' => 'b']])
        ->assertJsonValidationErrorFor('endpoint');
})->with(['https://127.0.0.1/x', 'https://127.1/x', 'https://10.0.0.5/x', 'https://169.254.169.254/x', 'https://[::1]/x', 'https://localhost/x', 'https://db.internal/x', 'https://redis/x']);

it('accepts a real notification address', function () {
    fakeDns(['142.250.1.1']);
    [$account, $employee] = staffMember();

    $this->actingAs($account, 'admin')->postJson(route('staff.alerts.push'), ['endpoint' => 'https://fcm.googleapis.com/fcm/send/abc', 'keys' => ['p256dh' => 'a', 'auth' => 'b']])
        ->assertOk();
});

it('does not send staff reminders to an account that is switched off', function () {
    Mail::fake();
    staffMember()[1]->update(['contract_ends_on' => now()->addDays(HrReminders::CONTRACT_DAYS[0])->toDateString()]);
    Admin::factory()->regular()->withPermissions(['employees'])->create(['disabled_at' => now(), 'email' => 'gone@example.com']);

    app(HrReminders::class)->run();

    expect(DB::connection('admin')->table('staff_notices')->whereIn('admin_id', Admin::query()->whereNotNull('disabled_at')->pluck('id'))->count())->toBe(0);
});

it('suggests the month before this one on the last day of a month', function () {
    $this->travelTo(now(AttendanceClock::TIMEZONE)->setDate(2027, 3, 31)->setTime(12, 0));

    $this->actingAs(Admin::factory()->create(), 'admin')->get(route('admin.payroll.index'))
        ->assertInertia(fn ($page) => $page->where('suggested_period', '2027-02'));
});

it('opens a salary letter only with Payroll access, or for the person it is about', function () {
    Storage::fake('local');
    Storage::disk('local')->put('employee-documents/letter.pdf', 'x');
    [$account, $employee] = staffMember();
    $id = insertRow('employee_documents', ['employee_id' => $employee->id, 'file_path' => 'employee-documents/letter.pdf', 'original_name' => 'letter.pdf', 'shows_salary' => true]);
    $account->update(['module_permissions' => ['employees']]);

    $hr = Admin::factory()->regular()->withPermissions(['employees'])->create();
    $payroll = Admin::factory()->regular()->withPermissions(['employees', 'payroll'])->create();

    $this->actingAs($hr, 'admin')->get(route('admin.employees.documents.download', $id))->assertForbidden();
    $this->get(route('admin.employees.documents.index'))->assertInertia(fn ($page) => $page->where('documents.0.can_open', false));
    $this->flushSession();
    $this->actingAs($payroll, 'admin')->get(route('admin.employees.documents.download', $id))->assertOk();
    $this->flushSession();
    $this->actingAs($account->fresh(), 'admin')->get(route('admin.employees.documents.download', $id))->assertOk();
});

it('lets only Payroll remove a salary letter, and hides the button from everyone else', function () {
    Storage::fake('local');
    Storage::disk('local')->put('employee-documents/letter.pdf', 'x');
    [, $employee] = staffMember();
    $id = insertRow('employee_documents', ['employee_id' => $employee->id, 'file_path' => 'employee-documents/letter.pdf', 'original_name' => 'letter.pdf', 'shows_salary' => true]);

    $hr = Admin::factory()->regular()->withPermissions(['employees'])->create();
    $payroll = Admin::factory()->regular()->withPermissions(['employees', 'payroll'])->create();

    $this->actingAs($hr, 'admin')->get(route('admin.employees.documents.index'))->assertInertia(fn ($page) => $page->where('documents.0.can_remove', false));
    $this->delete(route('admin.employees.documents.destroy', $id))->assertForbidden();
    expect(DB::connection('admin')->table('employee_documents')->where('id', $id)->exists())->toBeTrue();

    $this->flushSession();
    $this->actingAs($payroll, 'admin')->get(route('admin.employees.documents.index'))->assertInertia(fn ($page) => $page->where('documents.0.can_remove', true));
    $this->delete(route('admin.employees.documents.destroy', $id))->assertRedirect();
    expect(DB::connection('admin')->table('employee_documents')->where('id', $id)->exists())->toBeFalse();
});

it('refuses a public name that points inside our own network', function (string $address) {
    fakeDns(['142.250.1.1', $address]);
    [$account] = staffMember();

    $this->actingAs($account, 'admin')->postJson(route('staff.alerts.push'), ['endpoint' => 'https://push.evil.example.com/x', 'keys' => ['p256dh' => 'a', 'auth' => 'b']])
        ->assertJsonValidationErrorFor('endpoint');
})->with(['127.0.0.1', '10.1.2.3', '100.64.0.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fd00::1']);

it('drops a device that has started pointing inside, at the moment of sending', function () {
    $admin = Admin::factory()->regular()->create();
    $admin->updatePushSubscription('https://push.example.com/x', 'a', 'b');

    fakeDns([]);
    (new StaffAlertPush('t', '/'))->shouldSend($admin, 'webpush');
    expect($admin->pushSubscriptions()->count())->toBe(1);

    fakeDns(['10.0.0.1']);
    (new StaffAlertPush('t', '/'))->shouldSend($admin, 'webpush');
    expect($admin->pushSubscriptions()->count())->toBe(0);
});

it('goes by the office calendar in the first hours of the night', function () {
    // 01:00 on 1 April in Dhaka is still 31 March on the server's clock.
    $this->travelTo(Carbon::parse('2027-04-01 01:00', AttendanceClock::TIMEZONE));
    $holiday = insertRow('company_holidays', ['name' => 'Eid', 'holiday_on' => '2027-04-01', 'is_optional' => true]);
    [$account] = staffMember();

    $this->actingAs($account, 'admin')->post(route('staff.leave.optional', $holiday))->assertSessionHasErrors('optional');

    $this->flushSession();
    $this->actingAs(Admin::factory()->create(), 'admin')->post(route('admin.payroll.generate'), ['period' => '2027-03', 'festival_bonus' => false])
        ->assertSessionDoesntHaveErrors('period');
});

it('says so, and saves nothing, when the PDF cannot be made', function () {
    Storage::fake('local');
    Pdf::shouldReceive('view->format->save')->andThrow(new RuntimeException('node: not found'));
    [, $employee] = staffMember();
    $template = DocumentTemplate::create(['title' => 'Certificate', 'body' => 'Hello {{ name }}']);

    $this->actingAs(Admin::factory()->create(), 'admin')->post(route('admin.employees.paperwork.templates.generate', $template), ['employee_id' => $employee->id])
        ->assertSessionHas('error');

    expect(DB::connection('admin')->table('employee_documents')->count())->toBe(0);
});
