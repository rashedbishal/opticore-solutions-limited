<?php

use App\Models\Admin;
use App\Models\EditPermission;
use App\Models\Role;
use App\Models\StaffNotice;
use App\Models\User;
use App\Support\Audit\AuditLogger;
use App\Support\Backup\RestoreBackup;
use App\Support\DatabaseBackupService;
use App\Support\Permissions\PermissionCatalogue;
use App\Support\Security\AccountLock;
use App\Support\Security\Sessions;
use Illuminate\Auth\Events\Failed;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/*
 * Who may open what in the Governance section. Every route of the section is listed here; the last test fails when a
 * route is added and not listed, so a new page cannot ship without someone deciding who it is for.
 */
const MOTHER = 'mother admin only';
const SUPER = 'mother admin and full access';
const USERS_PAGE = 'the Admins permission';
const CONFIG_PAGE = 'the Configuration permission';
const ANY_STAFF = 'any signed-in staff account';

function governanceRoutes(): array
{
    return [
        'admin.users.index' => USERS_PAGE,
        'admin.users.create' => MOTHER,
        'admin.users.store' => MOTHER,
        'admin.users.edit' => USERS_PAGE,
        'admin.users.update' => USERS_PAGE,
        'admin.users.destroy' => MOTHER,
        'admin.roles.index' => MOTHER,
        'admin.roles.store' => MOTHER,
        'admin.roles.update' => MOTHER,
        'admin.roles.destroy' => MOTHER,
        'admin.configuration.index' => CONFIG_PAGE,
        'admin.configuration.backup' => MOTHER,
        'admin.configuration.agency.edit' => CONFIG_PAGE,
        'admin.configuration.agency.update' => CONFIG_PAGE,
        'admin.configuration.messages.index' => CONFIG_PAGE,
        'admin.configuration.messages.update' => CONFIG_PAGE,
        'admin.configuration.messages.destroy' => CONFIG_PAGE,
        'admin.configuration.terms.index' => CONFIG_PAGE,
        'admin.configuration.terms.store' => SUPER,
        'admin.configuration.modules.index' => MOTHER,
        'admin.configuration.modules.update' => MOTHER,
        'admin.configuration.restore.index' => MOTHER,
        'admin.configuration.restore.store' => MOTHER,
        'admin.emergency.index' => MOTHER,
        'admin.emergency.toggle' => MOTHER,
        'admin.emergency.suspend' => MOTHER,
        'admin.emergency.restore' => MOTHER,
        'admin.storage-cleanup.index' => MOTHER,
        'admin.storage-cleanup.preview' => MOTHER,
        'admin.storage-cleanup.recycle' => MOTHER,
        'admin.storage-cleanup.run' => MOTHER,
        'admin.storage-cleanup.empty' => MOTHER,
        'admin.storage-cleanup.bin.preview' => MOTHER,
        'admin.storage-cleanup.bin.restore' => MOTHER,
        'admin.storage-cleanup.bin.destroy' => MOTHER,
        'admin.application-log.index' => MOTHER,
        'admin.application-log.destroy' => MOTHER,
        'admin.application-log.clear' => MOTHER,
        'admin.application-log.files.destroy' => MOTHER,
        'admin.locked-accounts.index' => SUPER,
        'admin.locked-accounts.unlock' => SUPER,
        'screen.recycle-bin' => SUPER,
        'screen.recycle-bin.restore' => SUPER,
        'screen.recycle-bin.erase' => SUPER,
        'screen.reasons' => SUPER,
        'screen.reasons.save' => SUPER,
        'screen.edit-approvals' => SUPER,
        'screen.edit-approvals.decide' => SUPER,
        'screen.sessions' => ANY_STAFF,
        'screen.sessions.end' => ANY_STAFF,
        'pulse' => MOTHER,
        'health' => MOTHER,
        'horizon.index' => MOTHER,
    ];
}

/**
 * Real records for the addresses: with a made-up id the app answers "not found" before it asks who is calling, and
 * the test would prove nothing.
 *
 * @return array<string, int|string>
 */
function governanceRecords(): array
{
    [, $employee] = staffMember();
    $item = strtolower((string) Str::ulid());
    insertRow('storage_recycle_items', ['id' => $item, 'disk' => 'public', 'original_path' => 'x/a.txt', 'bin_path' => "storage-recycle/{$item}/a.txt", 'expires_at' => now()->addDay()], 'pgsql');

    return [
        'role' => Role::create(['name' => 'Target role', 'guard_name' => 'admin'])->id,
        'employee' => $employee->id,
        'item' => $item,
        'permission' => insertRow('edit_permissions', ['requester_admin_id' => 999999, 'status' => 'pending', 'created_at' => now()], (new EditPermission)->getConnectionName() ?? config('database.default')),
    ];
}

function governanceAddress(string $name, Admin $target, array $records = []): array
{
    $route = Route::getRoutes()->getByName($name);
    $uri = preg_replace_callback('/\{(\w+)\??\}/', fn (array $m): string => (string) ($records[$m[1]] ?? match ($m[1]) {
        'user', 'admin' => (string) $target->id,
        'type' => 'department',
        'key' => 'order_received',
        'module' => 'blogs',
        'view' => '',
        default => '999999',
    }), $route->uri());

    return [$route->methods()[0], '/'.rtrim($uri, '/')];
}

beforeEach(function () {
    // nothing here may touch real files, make a real backup or restore one
    Storage::fake('local');
    Storage::fake('public');
    $this->app->useStoragePath(sys_get_temp_dir().'/governance-access-'.getmypid());
    @mkdir(storage_path('logs'), 0700, true);
    $this->mock(DatabaseBackupService::class)->shouldReceive('createZipArchive')->andThrow(new RuntimeException('not in this test'));
    $this->mock(RestoreBackup::class)->shouldNotReceive('restore');
});

it('refuses everyone who may not use a Governance route, and lets the others in', function (string $who) {
    $target = Admin::factory()->regular()->create();
    $admin = match ($who) {
        'mother' => Admin::factory()->create(['is_super_admin' => true]),
        'full access' => Admin::factory()->fullAccess()->create(),
        'Admins permission' => Admin::factory()->withPermissions(['users'])->create(),
        'Configuration permission' => Admin::factory()->withPermissions(['configuration'])->create(),
        default => Admin::factory()->regular()->create(),
    };

    $allowed = fn (string $rule): bool => match ($rule) {
        MOTHER => $who === 'mother',
        SUPER => in_array($who, ['mother', 'full access'], true),
        USERS_PAGE => in_array($who, ['mother', 'full access', 'Admins permission'], true),
        CONFIG_PAGE => in_array($who, ['mother', 'full access', 'Configuration permission'], true),
        ANY_STAFF => true,
    };
    $records = governanceRecords();
    $wrong = [];

    foreach (governanceRoutes() as $name => $rule) {
        [$method, $url] = governanceAddress($name, $target, $records);
        $status = $this->actingAs($admin, 'admin')->call($method, $url)->status();
        // "not found" for a made-up record and "fill this in" both mean the person got past the door
        $refused = $status === 403;

        // a page that breaks has not shown who it is for (the backup is made to fail on purpose here)
        if ($status >= 500 && $name !== 'admin.configuration.backup') {
            $wrong[] = "{$method} {$url} broke with {$status}";
        }

        if ($refused === $allowed($rule)) {
            $wrong[] = "{$method} {$url} answered {$status}, but it is for {$rule}";
        }
    }

    expect($wrong)->toBe([]);
})->with(['mother', 'full access', 'Admins permission', 'Configuration permission', 'no permission']);

it('gives a client and a signed-out visitor nothing in the Governance section', function (string $who) {
    $target = Admin::factory()->regular()->create();
    $who === 'client' && $this->actingAs(User::factory()->create(), 'web');
    $records = governanceRecords();
    $wrong = [];

    foreach (array_keys(governanceRoutes()) as $name) {
        [$method, $url] = governanceAddress($name, $target, $records);
        $status = $this->call($method, $url)->status();

        if (! in_array($status, [302, 401, 403, 404], true)) {
            $wrong[] = "{$method} {$url} answered {$status}";
        }
    }

    expect($wrong)->toBe([]);
})->with(['client', 'signed out']);

it('lists every Governance route', function () {
    $found = collect(Route::getRoutes()->getRoutesByName())->keys()
        ->filter(fn (string $name): bool => preg_match('/^(admin\.(users|roles|configuration|emergency|storage-cleanup|application-log|locked-accounts)\.|screen\.(recycle-bin|sessions|reasons|edit-approvals)|(pulse|health|horizon\.index)$)/', $name) === 1)
        ->sort()->values()->all();

    expect($found)->toBe(collect(governanceRoutes())->keys()->sort()->values()->all());
});

/*
 * Admin accounts and roles: what is written down, who is told, and what happens to a half-done change.
 */

/** The history entry of one record, read from the admin database. */
function governanceAuditRow(string $action, int|string $id, string $type = Admin::class): ?object
{
    return DB::connection('admin')->table('audit_logs')->where('auditable_type', $type)->where('auditable_id', (string) $id)->where('action', $action)->latest('id')->first();
}

function governanceMother(): Admin
{
    return Admin::factory()->create(['is_super_admin' => true]);
}

it('writes down who made and who deleted an admin, and never the password', function () {
    $mother = governanceMother();

    $this->actingAs($mother, 'admin')->post('/admin/users', ['name' => 'Fresh Face', 'email' => 'fresh.face@example.test', 'password' => 'Plenty-Of-Chars-42!', 'permissions' => ['blogs']])->assertSessionHasNoErrors();
    $admin = Admin::query()->where('email', 'fresh.face@example.test')->firstOrFail();

    $made = governanceAuditRow('created', $admin->id);
    expect($made)->not->toBeNull()
        ->and((int) $made->actor_id)->toBe($mother->id)
        ->and(json_decode($made->new_values, true))->toMatchArray(['email' => 'fresh.face@example.test', 'extra_permissions' => ['blogs']])
        ->and($made->new_values)->not->toContain('Plenty-Of-Chars-42!');

    $this->delete("/admin/users/{$admin->id}")->assertSessionHas('success');

    $gone = governanceAuditRow('deleted', $admin->id);
    expect($gone)->not->toBeNull()
        ->and(json_decode($gone->old_values, true))->toMatchArray(['email' => 'fresh.face@example.test'])
        ->and(json_decode($gone->new_values, true))->toMatchArray(['deleted_by' => $mother->name]);
});

it('makes an admin the mother admin created choose a new password at the first sign-in, from the CMS too', function () {
    $mother = governanceMother();

    $this->actingAs($mother, 'admin')->post('/admin/users', ['name' => 'First Day', 'email' => 'first.day@example.test', 'password' => 'Plenty-Of-Chars-42!'])->assertSessionHasNoErrors();
    $admin = Admin::query()->where('email', 'first.day@example.test')->firstOrFail();

    expect((bool) $admin->must_change_password)->toBeTrue()
        ->and(now()->diffInMinutes($admin->password_changed_at, true))->toBeLessThan(1);

    // a CMS page, not a staff page: it still sends the person to choose their own password
    $this->flushSession();
    $this->actingAs($admin, 'admin')->get('/admin/dashboard')->assertRedirect(route('staff.password.expired'));

    $this->post(route('staff.password.renew'), ['current_password' => 'Plenty-Of-Chars-42!', 'password' => 'Brand-New-Pass-77!', 'password_confirmation' => 'Brand-New-Pass-77!'])->assertRedirect(route('admin.home'));

    expect((bool) $admin->fresh()->must_change_password)->toBeFalse();
});

it('shows the Admins screens only the fields they use', function () {
    $mother = governanceMother();
    $other = Admin::factory()->regular()->create();
    $other->forceFill(['failed_logins' => 2, 'locked_at' => now(), 'suspension_reason' => 'a private note'])->save();
    $hidden = ['failed_logins', 'locked_at', 'suspension_reason', 'two_factor_confirmed_at', 'must_change_password', 'disabled_at', 'email_digest', 'password'];

    $this->actingAs($mother, 'admin')->get('/admin/users')->assertInertia(fn ($page) => $page
        ->has('users.data.0', fn ($user) => $user->hasAll(['id', 'name', 'email', 'is_super_admin', 'full_access', 'created_at', 'owned_leads_count'])->missingAll($hidden)->etc()));

    $this->get("/admin/users/{$other->id}/edit")->assertInertia(fn ($page) => $page
        ->has('user', fn ($user) => $user->hasAll(['id', 'name', 'email', 'full_access', 'lead_role'])->missingAll($hidden)->etc()));
});

it('answers not found, not an error, for an id too big to exist', function (string $method, string $url) {
    $this->actingAs(governanceMother(), 'admin')->call($method, $url)->assertNotFound();
})->with([
    ['GET', '/admin/users/99999999999999999999/edit'],
    ['PUT', '/admin/users/99999999999999999999'],
    ['DELETE', '/admin/users/99999999999999999999'],
    ['POST', '/admin/locked-accounts/99999999999999999999'],
    ['PUT', '/admin/roles/99999999999999999999'],
    ['DELETE', '/admin/roles/99999999999999999999'],
]);

it('keeps an admin change all or nothing: if the history cannot be written, nothing is saved and nobody is told', function () {
    $mother = governanceMother();
    $other = Admin::factory()->regular()->create();
    $this->mock(AuditLogger::class)->shouldReceive('record')->andThrow(new RuntimeException('history is down'));
    $this->withoutExceptionHandling();

    expect(fn () => $this->actingAs($mother, 'admin')->put("/admin/users/{$other->id}", ['name' => 'Renamed', 'email' => $other->email, 'permissions' => ['blogs'], 'reason' => 'Needs the blog']))->toThrow(RuntimeException::class);

    expect($other->fresh()->name)->toBe($other->name)
        ->and($other->fresh()->canAccess('blogs'))->toBeFalse()
        ->and(StaffNotice::query()->where('admin_id', $other->id)->count())->toBe(0);
});

it('keeps deleting an admin all or nothing: if the history cannot be written, the account and its sign-ins stay', function () {
    $mother = governanceMother();
    $other = Admin::factory()->regular()->create();
    DB::connection('admin')->table('admin_sessions')->insert(['admin_id' => $other->id, 'token_hash' => str_repeat('b', 64), 'last_seen_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
    $this->mock(AuditLogger::class)->shouldReceive('record')->andThrow(new RuntimeException('history is down'));
    $this->withoutExceptionHandling();

    expect(fn () => $this->actingAs($mother, 'admin')->delete("/admin/users/{$other->id}"))->toThrow(RuntimeException::class);

    expect(Admin::query()->whereKey($other->id)->exists())->toBeTrue()
        ->and(DB::connection('admin')->table('admin_sessions')->where('admin_id', $other->id)->whereNull('ended_at')->count())->toBe(1);
});

it('counts a wrong password in the database, not from the copy of the account it was handed', function () {
    Mail::fake();
    config(['security.lock_after' => 5]);
    $admin = Admin::factory()->regular()->create();
    $stale = Admin::query()->findOrFail($admin->id);
    // two other wrong passwords were counted while this request was already running
    Admin::query()->whereKey($admin->id)->toBase()->update(['failed_logins' => 3]);

    app(AccountLock::class)->failed(new Failed('admin', $stale, []));
    expect((int) $admin->fresh()->failed_logins)->toBe(4)
        ->and($admin->fresh()->locked_at)->toBeNull();

    app(AccountLock::class)->failed(new Failed('admin', $stale, []));
    expect((int) $admin->fresh()->failed_logins)->toBe(5)
        ->and($admin->fresh()->locked_at)->not->toBeNull();
});

it('refuses a password so long that hashing it is a way to slow the server', function (string $method, string $url) {
    $mother = governanceMother();
    $other = Admin::factory()->regular()->create();
    $url = str_replace('{id}', (string) $other->id, $url);

    $this->actingAs($mother, 'admin')->call($method, $url, ['name' => 'Long One', 'email' => 'long.one@example.test', 'password' => str_repeat('a1B!', 60)])->assertSessionHasErrors('password');
})->with([['POST', '/admin/users'], ['PUT', '/admin/users/{id}']]);

it('does not say an admin was updated when the person may change nothing', function () {
    $holder = Admin::factory()->withPermissions(['users'])->create();
    $other = Admin::factory()->regular()->create();

    $this->actingAs($holder, 'admin')->put("/admin/users/{$other->id}", ['name' => 'Sneaky', 'email' => $other->email])
        ->assertRedirect(route('admin.users.index'))
        ->assertSessionHas('error')
        ->assertSessionMissing('success');

    expect($other->fresh()->name)->toBe($other->name);
});

it('signs the mother admin out everywhere else when she changes her own password, and keeps this sign-in', function () {
    $mother = governanceMother();
    $row = fn (string $token): array => ['admin_id' => $mother->id, 'token_hash' => hash('sha256', $token), 'last_seen_at' => now(), 'created_at' => now(), 'updated_at' => now()];
    DB::connection('admin')->table('admin_sessions')->insert([$row('this-device'), $row('stolen-device')]);

    $this->withSession([Sessions::KEY => 'this-device'])->actingAs($mother, 'admin')
        ->put("/admin/users/{$mother->id}", ['name' => $mother->name, 'email' => $mother->email, 'password' => 'Another-Pass-123!'])
        ->assertSessionHasNoErrors();

    $ended = fn (string $token) => DB::connection('admin')->table('admin_sessions')->where('token_hash', hash('sha256', $token))->value('ended_at');
    expect($ended('stolen-device'))->not->toBeNull()
        ->and($ended('this-device'))->toBeNull();
});

it('writes a role change down with its reason and tells everyone who holds the role', function () {
    Mail::fake();
    PermissionCatalogue::ensure();
    $mother = governanceMother();
    $this->actingAs($mother, 'admin')->post('/admin/roles', ['name' => 'Helpers', 'permissions' => ['blogs']])->assertSessionHasNoErrors();
    $role = Role::query()->where('name', 'Helpers')->firstOrFail();
    $holder = Admin::factory()->regular()->create();
    $holder->setCustomRoles(['Helpers']);

    expect(governanceAuditRow('created', $role->id, Role::class))->not->toBeNull();

    // changing what the role gives, without saying why
    $this->put("/admin/roles/{$role->id}", ['name' => 'Helpers', 'permissions' => ['blogs', 'faqs']])->assertSessionHasErrors('reason');
    expect($role->fresh()->permissions->pluck('name')->all())->toBe(['blogs']);

    $this->put("/admin/roles/{$role->id}", ['name' => 'Helpers', 'permissions' => ['blogs', 'faqs'], 'reason' => 'Writers also keep the FAQs'])->assertSessionHasNoErrors();

    $entry = governanceAuditRow('updated', $role->id, Role::class);
    expect($entry->reason)->toBe('Writers also keep the FAQs')
        ->and(json_decode($entry->old_values, true)['permissions'])->toBe(['blogs'])
        ->and(json_decode($entry->new_values, true)['permissions'])->toBe(['blogs', 'faqs'])
        ->and(StaffNotice::query()->where('admin_id', $holder->id)->where('title', 'Your access was changed')->where('body', 'like', '%Writers also keep the FAQs%')->count())->toBe(1);

    // saving it again unchanged needs no reason and leaves nothing behind
    $this->put("/admin/roles/{$role->id}", ['name' => 'Helpers', 'permissions' => ['blogs', 'faqs']])->assertSessionHasNoErrors()->assertSessionHas('success', 'Nothing was changed.');
    expect(DB::connection('admin')->table('audit_logs')->where('auditable_type', Role::class)->where('action', 'updated')->count())->toBe(1);
});

it('asks why before deleting a role, writes the reason down and tells the people who held it', function () {
    Mail::fake();
    PermissionCatalogue::ensure();
    $mother = governanceMother();
    $role = Role::create(['name' => 'Short lived', 'guard_name' => 'admin']);
    $role->syncPermissions(['blogs']);
    $holder = Admin::factory()->regular()->create();
    $holder->setCustomRoles(['Short lived']);

    $this->actingAs($mother, 'admin')->delete("/admin/roles/{$role->id}")->assertSessionHasErrors('reason');
    expect(Role::query()->whereKey($role->id)->exists())->toBeTrue();

    $this->delete("/admin/roles/{$role->id}", ['reason' => 'Nobody needs it any more'])->assertSessionHasNoErrors();

    $entry = governanceAuditRow('deleted', $role->id, Role::class);
    expect(Role::query()->whereKey($role->id)->exists())->toBeFalse()
        ->and($entry->reason)->toBe('Nobody needs it any more')
        ->and(json_decode($entry->old_values, true))->toMatchArray(['name' => 'Short lived', 'permissions' => ['blogs']])
        ->and(StaffNotice::query()->where('admin_id', $holder->id)->where('body', 'like', '%Nobody needs it any more%')->count())->toBe(1);
});
