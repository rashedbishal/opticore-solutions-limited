<?php

require_once __DIR__.'/Leads/ChannelHelpers.php';

use App\Jobs\SendStaffAppPush;
use App\Leads\CallingApp\CallingAppFirebase;
use App\Leads\Enums\CallStatus;
use App\Leads\Enums\LeadSourceType;
use App\Leads\Jobs\SendStaffAppCallPush;
use App\Leads\Models\Lead;
use App\Leads\Models\LeadCall;
use App\Models\Admin;
use App\Support\Orders\OrderNotifications;
use App\Support\StaffApp\StaffAppDevice;
use App\Support\StaffApp\StaffAppFirebase;
use App\Support\StaffApp\StaffAppPush;
use Illuminate\Http\UploadedFile;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Kreait\Firebase\Contract\Messaging;
use Kreait\Firebase\Exception\Messaging\NotFound;
use Kreait\Firebase\Messaging\MessageTarget;
use Kreait\Firebase\Messaging\MulticastSendReport;
use Kreait\Firebase\Messaging\SendReport;

function staffAppKey(string $project = 'opticore-staff'): array
{
    return ['type' => 'service_account', 'project_id' => $project, 'client_email' => 'x@'.$project.'.iam.gserviceaccount.com', 'private_key' => "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n"];
}

function phone(Admin $admin, string $token = 'token-1'): StaffAppDevice
{
    return StaffAppDevice::create(['admin_id' => $admin->id, 'token' => $token, 'platform' => 'android', 'device_name' => 'Pixel']);
}

/**
 * Replaces Firebase with a recorder. Tokens listed in $unknown are reported as gone.
 *
 * @param  array<int, string>  $unknown
 * @return ArrayObject<int, array{message: array<string, mixed>, tokens: array<int, string>}>
 */
function fakeFirebase(array $unknown = []): ArrayObject
{
    $sent = new ArrayObject;

    $messaging = Mockery::mock(Messaging::class);
    $messaging->shouldReceive('sendMulticast')->andReturnUsing(function ($message, $tokens) use ($sent, $unknown) {
        $sent->append(['message' => $message->jsonSerialize(), 'tokens' => $tokens]);

        return MulticastSendReport::withItems(array_map(
            fn (string $token) => in_array($token, $unknown, true)
                ? SendReport::failure(MessageTarget::with(MessageTarget::TOKEN, $token), NotFound::becauseTokenNotFound($token))
                : SendReport::success(MessageTarget::with(MessageTarget::TOKEN, $token), ['name' => 'projects/x/messages/1']),
            $tokens,
        ));
    });

    $firebase = Mockery::mock(StaffAppFirebase::class);
    $firebase->shouldReceive('isConfigured')->andReturn(true);
    $firebase->shouldReceive('messaging')->andReturn($messaging);
    app()->instance(StaffAppFirebase::class, $firebase);

    return $sent;
}

class StaffAppAlert extends Notification
{
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return ['title' => 'New lead received', 'message' => 'Jane via Facebook', 'url' => '/admin/leads'];
    }
}

// ── Registering phones ────────────────────────────────────────────────────

it('registers a phone for the signed-in person only', function () {
    $this->postJson(route('staff-app.devices.store'), ['token' => 't', 'platform' => 'android'])->assertUnauthorized();

    $admin = Admin::factory()->create();
    $this->actingAs($admin, 'admin')
        ->postJson(route('staff-app.devices.store'), ['token' => 'token-1', 'platform' => 'ios', 'device_name' => 'iPhone'])
        ->assertOk();

    $device = StaffAppDevice::sole();
    expect($device->admin_id)->toBe($admin->id)
        ->and($device->platform)->toBe('ios')
        ->and($device->device_name)->toBe('iPhone')
        ->and($device->last_seen_at)->not->toBeNull();
});

it('validates the phone details', function () {
    $this->actingAs(Admin::factory()->create(), 'admin');

    $this->postJson(route('staff-app.devices.store'), [])->assertJsonValidationErrors(['token', 'platform']);
    $this->postJson(route('staff-app.devices.store'), ['token' => 't', 'platform' => 'windows'])->assertJsonValidationErrors('platform');
    $this->postJson(route('staff-app.devices.store'), ['token' => str_repeat('a', 1025), 'platform' => 'android'])->assertJsonValidationErrors('token');
    expect(StaffAppDevice::count())->toBe(0);
});

it('hands a phone to whoever signs in on it next, without duplicating it', function () {
    $first = Admin::factory()->create();
    $second = Admin::factory()->create();

    $this->actingAs($first, 'admin')->postJson(route('staff-app.devices.store'), ['token' => 'shared', 'platform' => 'android'])->assertOk();
    $this->flushSession();
    app('auth')->forgetGuards();
    $this->actingAs($second, 'admin')->postJson(route('staff-app.devices.store'), ['token' => 'shared', 'platform' => 'android'])->assertOk();

    expect(StaffAppDevice::count())->toBe(1)->and(StaffAppDevice::sole()->admin_id)->toBe($second->id);
});

it('stops alerts for a phone on sign-out, using only its own token', function () {
    phone(Admin::factory()->create(), 'token-1');
    phone(Admin::factory()->create(), 'token-2');

    $this->postJson(route('staff-app.devices.forget'), ['token' => 'token-1'])->assertOk();
    $this->postJson(route('staff-app.devices.forget'), ['token' => 'unknown'])->assertOk();
    $this->postJson(route('staff-app.devices.forget'), [])->assertJsonValidationErrors('token');

    expect(StaffAppDevice::pluck('token')->all())->toBe(['token-2']);
});

// ── The Firebase key ──────────────────────────────────────────────────────

it('accepts any real service-account key and keeps it encrypted', function () {
    $firebase = app(StaffAppFirebase::class);

    expect($firebase->isConfigured())->toBeFalse()
        ->and(StaffAppFirebase::validationError(['type' => 'user']))->not->toBeNull()
        ->and(StaffAppFirebase::validationError('nope'))->not->toBeNull()
        ->and(StaffAppFirebase::validationError(staffAppKey()))->toBeNull();

    $firebase->store(staffAppKey('my-project'));
    expect($firebase->isConfigured())->toBeTrue()
        ->and($firebase->summary())->toBe(['project_id' => 'my-project', 'client_email' => 'x@my-project.iam.gserviceaccount.com'])
        ->and(DB::table('lead_settings')->value('staff_app_firebase_service_account'))->not->toContain('my-project');

    $firebase->remove();
    expect($firebase->isConfigured())->toBeFalse();
});

// ── Sending ───────────────────────────────────────────────────────────────

it('queues nothing unless the key is set and the person has a phone', function () {
    Queue::fake();
    $admin = Admin::factory()->create();

    StaffAppPush::toAdmins([$admin->id], 'T', 'B', '/staff');
    Queue::assertNothingPushed();

    phone($admin);
    StaffAppPush::toAdmins([$admin->id], 'T', 'B', '/staff');
    Queue::assertNothingPushed(); // phone but no Firebase key

    app(StaffAppFirebase::class)->store(staffAppKey());
    StaffAppPush::toAdmins([], 'T', 'B', '/staff');
    StaffAppPush::toAdmins([Admin::factory()->create()->id], 'T', 'B', '/staff'); // someone without a phone
    Queue::assertNothingPushed();

    StaffAppPush::toAdmins([$admin->id], 'T', 'B', '/staff');
    Queue::assertPushed(SendStaffAppPush::class, 1);
});

it('sends the alert to every phone of the person and opens the right page', function () {
    $admin = Admin::factory()->create();
    $other = Admin::factory()->create();
    phone($admin, 'a-1');
    phone($admin, 'a-2');
    phone($other, 'b-1');
    app(StaffAppFirebase::class)->store(staffAppKey());
    $sent = fakeFirebase();

    StaffAppPush::toAdmins([$admin->id], 'Hello', 'World', '/staff/tasks', urgent: true, tag: 'wa-call-9');

    expect($sent)->toHaveCount(1);
    $push = $sent[0];
    expect($push['tokens'])->toEqualCanonicalizing(['a-1', 'a-2'])
        ->and($push['message']['notification'])->toMatchArray(['title' => 'Hello', 'body' => 'World'])
        ->and($push['message']['data'])->toBe(['url' => '/staff/tasks'])
        ->and($push['message']['android']['priority'])->toBe('high')
        ->and($push['message']['android']['notification'])->toMatchArray(['channel_id' => 'staff_alerts', 'tag' => 'wa-call-9'])
        ->and($push['message']['apns']['headers'])->toMatchArray(['apns-priority' => '10', 'apns-collapse-id' => 'wa-call-9']);
});

it('removes phones that Firebase no longer knows', function () {
    $admin = Admin::factory()->create();
    phone($admin, 'live');
    phone($admin, 'dead');
    app(StaffAppFirebase::class)->store(staffAppKey());
    fakeFirebase(unknown: ['dead']);

    StaffAppPush::toAdmins([$admin->id], 'T', 'B', '/staff');

    expect(StaffAppDevice::pluck('token')->all())->toBe(['live']);
});

// ── What triggers a push ──────────────────────────────────────────────────

it('pushes every bell alert, worded like the bell', function () {
    $admin = Admin::factory()->leadAgent()->create();
    phone($admin);
    app(StaffAppFirebase::class)->store(staffAppKey());
    $sent = fakeFirebase();

    $admin->notify(new StaffAppAlert);

    expect($sent)->toHaveCount(1)
        ->and($sent[0]['message']['notification'])->toMatchArray(['title' => 'New lead received', 'body' => 'Jane via Facebook'])
        ->and($sent[0]['message']['data'])->toBe(['url' => '/admin/leads']);
});

it('does not push a bell alert to someone without a phone, and never breaks the alert', function () {
    $admin = Admin::factory()->leadAgent()->create();
    app(StaffAppFirebase::class)->store(staffAppKey());
    $sent = fakeFirebase();

    $admin->notify(new StaffAppAlert);
    expect($sent)->toHaveCount(0)->and($admin->notifications()->count())->toBe(1);

    // Firebase failing must not stop the alert from being stored.
    phone($admin);
    $broken = Mockery::mock(StaffAppFirebase::class);
    $broken->shouldReceive('isConfigured')->andReturn(true);
    $broken->shouldReceive('messaging')->andThrow(new RuntimeException('Firebase is down'));
    app()->instance(StaffAppFirebase::class, $broken);
    $admin->notify(new StaffAppAlert);

    expect($admin->notifications()->count())->toBe(2);
});

it('pushes staff notices with only the subject', function () {
    Mail::fake();
    $admin = Admin::factory()->create();
    phone($admin);
    app(StaffAppFirebase::class)->store(staffAppKey());
    $sent = fakeFirebase();

    app(OrderNotifications::class)->toStaff($admin, 'Your payslip for 2026-12 is ready', 'Payslip ready', ['Secret detail line.'], 'See my payslips', '/staff/payslips');

    expect($sent)->toHaveCount(1)
        ->and($sent[0]['message']['notification'])->toMatchArray(['title' => 'Opticore', 'body' => 'Your payslip for 2026-12 is ready'])
        ->and(json_encode($sent[0]['message']))->not->toContain('Secret detail line')
        ->and($sent[0]['message']['data'])->toBe(['url' => '/staff/payslips']);
});

it('alerts the ringing person\'s phone for an incoming WhatsApp call, then replaces it when it ends', function () {
    // A new caller rings the lead managers.
    $manager = Admin::factory()->leadManager()->create();
    phone($manager);
    app(StaffAppFirebase::class)->store(staffAppKey());
    $sent = fakeFirebase();

    $source = metaSource(LeadSourceType::Whatsapp, ['app_secret' => 'shh']);
    $source->update(['calling_enabled' => true]);

    signedPost('/api/webhook/whatsapp', ['entry' => [['changes' => [['value' => [
        'metadata' => ['phone_number_id' => 'PHONE1', 'display_phone_number' => '+880 9600-000000'],
        'contacts' => [['wa_id' => '8801711000000', 'profile' => ['name' => 'Karim Caller']]],
        'calls' => [['id' => 'wacid.STAFF', 'event' => 'connect', 'from' => '8801711000000', 'to' => '8809600000000', 'timestamp' => (string) now()->getTimestamp(),
            'session' => ['sdp_type' => 'offer', 'sdp' => "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n"]]],
    ]]]]]], 'shh')->assertOk();

    $call = LeadCall::sole();
    $ring = collect($sent)->first(fn ($push) => ($push['message']['notification']['title'] ?? null) === 'Incoming WhatsApp call');

    expect($ring)->not->toBeNull()
        ->and($ring['message']['notification']['body'])->toBe('Karim Caller')
        ->and($ring['message']['data'])->toBe(['url' => '/admin/leads/'.$call->lead_id])
        ->and($ring['message']['android']['notification']['tag'])->toBe('wa-call-'.$call->id)
        ->and($ring['tokens'])->toBe(['token-1']);

    // When the ringing ends, the same alert is replaced (same tag).
    $call->update(['status' => CallStatus::Missed]);
    (new SendStaffAppCallPush($call->id, true))->handle();

    $ended = collect($sent)->first(fn ($push) => ($push['message']['notification']['title'] ?? null) === 'Call ended');
    expect($ended)->not->toBeNull()->and($ended['message']['android']['notification']['tag'])->toBe('wa-call-'.$call->id);
});

// ── The key upload (Lead Settings → Calling app) ──────────────────────────

it('lets only the mother admin save and remove the staff app key', function () {
    $this->actingAs(Admin::factory()->leadManager()->create(), 'admin')
        ->post(route('admin.lead-settings.calling-app.staff-app-firebase.store'), ['key' => UploadedFile::fake()->createWithContent('key.json', json_encode(staffAppKey()))])
        ->assertForbidden();
    expect(app(StaffAppFirebase::class)->isConfigured())->toBeFalse();

    $this->flushSession();
    app('auth')->forgetGuards();
    $this->actingAs(Admin::factory()->create(), 'admin');

    $this->post(route('admin.lead-settings.calling-app.staff-app-firebase.store'), ['key' => UploadedFile::fake()->createWithContent('key.json', json_encode(staffAppKey('opticore-staff')))])
        ->assertSessionHas('success');
    expect(app(StaffAppFirebase::class)->summary()['project_id'])->toBe('opticore-staff');

    $this->get(route('admin.lead-settings.calling-app.edit'))
        ->assertInertia(fn ($page) => $page
            ->where('staffAppFirebase.project_id', 'opticore-staff')
            ->where('firebase', null));

    $this->delete(route('admin.lead-settings.calling-app.staff-app-firebase.destroy'))->assertSessionHas('success');
    expect(app(StaffAppFirebase::class)->isConfigured())->toBeFalse();
});

it('refuses a file that is not a Firebase key, and leaves the calling app key alone', function () {
    $this->actingAs(Admin::factory()->create(), 'admin');
    app(CallingAppFirebase::class)->store(['type' => 'service_account', 'project_id' => 'optifin-calling', 'client_email' => 'c@x', 'private_key' => '-----BEGIN PRIVATE KEY-----']);

    $this->post(route('admin.lead-settings.calling-app.staff-app-firebase.store'), ['key' => UploadedFile::fake()->createWithContent('key.json', '{"type":"user"}')])
        ->assertSessionHasErrors('key');
    $this->post(route('admin.lead-settings.calling-app.staff-app-firebase.store'), [])->assertSessionHasErrors('key');

    expect(app(StaffAppFirebase::class)->isConfigured())->toBeFalse()
        ->and(app(CallingAppFirebase::class)->isConfigured())->toBeTrue();

    // Removing the staff app key never touches the calling app's.
    app(StaffAppFirebase::class)->store(staffAppKey());
    $this->delete(route('admin.lead-settings.calling-app.staff-app-firebase.destroy'));
    expect(app(CallingAppFirebase::class)->isConfigured())->toBeTrue();
});
