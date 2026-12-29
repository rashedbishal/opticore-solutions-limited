<?php

use App\Models\Admin;
use App\Models\EditPermission;
use App\Models\Role;
use App\Models\User;
use App\Support\Backup\RestoreBackup;
use App\Support\DatabaseBackupService;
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
