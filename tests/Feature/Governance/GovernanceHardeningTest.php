<?php

use App\Models\Admin;
use App\Models\Role;
use App\Support\AgencySettings;
use App\Support\DatabaseBackupService;
use App\Support\ModuleFlags;
use App\Support\StorageCleanup\UnusedFiles;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->mother = Admin::factory()->create(['is_super_admin' => true]);
});

it('finds admins whatever the letter case, and survives a search sent as a list', function () {
    Admin::factory()->regular()->create(['name' => 'Karim Ahmed', 'email' => 'karim@example.com']);
    Admin::factory()->regular()->create(['name' => 'Someone Else', 'email' => 'other@example.com']);
    $this->actingAs($this->mother, 'admin');

    $this->get('/admin/users?search=kARIM')->assertOk()->assertInertia(fn ($page) => $page->has('users.data', 1));
    $this->get('/admin/users?search=%25')->assertOk()->assertInertia(fn ($page) => $page->has('users.data', 0));
    $this->get('/admin/users?search[]=x')->assertOk();
});

it('lists admins without a query for each one', function () {
    $this->actingAs($this->mother, 'admin');
    $count = function (): int {
        DB::connection('admin')->flushQueryLog();
        DB::connection('admin')->enableQueryLog();
        $this->get('/admin/users')->assertOk();

        return count(DB::connection('admin')->getQueryLog());
    };

    Admin::factory()->withPermissions(['users'])->create();
    $count(); // the first visit also sets things up
    $few = $count();
    Admin::factory()->withPermissions(['users'])->count(6)->create();

    expect($count())->toBe($few);
});

it('counts the password expiry from a change made on the Admins screen', function () {
    $other = Admin::factory()->regular()->create();
    $other->forceFill(['password_changed_at' => now()->subDays(80)])->save();

    $this->actingAs($this->mother, 'admin')->put("/admin/users/{$other->id}", [
        'name' => $other->name, 'email' => $other->email, 'password' => 'Another-Pass-123!',
    ])->assertSessionHasNoErrors();

    expect(now()->diffInDays($other->fresh()->password_changed_at, true))->toBeLessThan(1);
});

it('ends the sign-ins of a deleted admin', function () {
    $other = Admin::factory()->regular()->create();
    DB::connection('admin')->table('admin_sessions')->insert(['admin_id' => $other->id, 'token_hash' => str_repeat('a', 64), 'last_seen_at' => now(), 'created_at' => now(), 'updated_at' => now()]);

    $this->actingAs($this->mother, 'admin')->delete("/admin/users/{$other->id}")->assertSessionHas('success');

    expect(DB::connection('admin')->table('admin_sessions')->where('admin_id', $other->id)->whereNull('ended_at')->count())->toBe(0);
});

it('asks for the password again before changing roles, module switches or lifting a suspension', function (string $method, string $url) {
    config(['security.confirm_sensitive' => true]);
    $role = Role::create(['name' => 'Helpers', 'guard_name' => 'admin']);

    $this->actingAs($this->mother, 'admin')
        ->{$method}(str_replace('{role}', (string) $role->id, $url), ['name' => 'Changed', 'enabled' => false])
        ->assertRedirect('/screen/confirm-password');

    expect($role->fresh()->name)->toBe('Helpers')->and(ModuleFlags::off('payroll'))->toBeFalse();
})->with([
    ['post', '/admin/roles'],
    ['put', '/admin/roles/{role}'],
    ['delete', '/admin/roles/{role}'],
    ['put', '/admin/configuration/modules/payroll'],
]);

it('does not claim to have switched a module that cannot be switched', function (string $module) {
    $this->actingAs($this->mother, 'admin')->put("/admin/configuration/modules/{$module}", ['enabled' => false])->assertStatus(422);
})->with(['users', 'configuration', 'pulse']);

it('opens the application log when its filters are sent as lists', function () {
    $this->actingAs($this->mother, 'admin')->get('/admin/application-log?file[]=a&search[]=b&level[]=c&page[]=d')->assertOk();
});

it('limits password guesses for deleting a log file', function () {
    $this->actingAs($this->mother, 'admin');
    $try = fn () => $this->delete('/admin/application-log/files', ['file' => 'laravel-2000-01-01.log', 'password' => 'wrong', 'password_again' => 'wrong']);

    foreach (range(1, 6) as $i) {
        $try()->assertRedirect();
    }

    $try()->assertStatus(429);
});

it('does not let a path slip past the protected folders of the clean-up', function (string $path) {
    expect(app(UnusedFiles::class)->allowed('local', $path))->toBeFalse();
})->with(['./invoices/a.pdf', 'resumes/./a.pdf', 'x//invoices/a.pdf', 'invoices\\x/a.pdf', '../a/b', '/etc/passwd']);

it('lists nothing as unused when the database cannot be searched', function () {
    Storage::fake('public');
    Storage::fake('local');
    Storage::disk('local')->put('resumes/old.pdf', 'x');
    touch(Storage::disk('local')->path('resumes/old.pdf'), now()->subDays(3)->getTimestamp());
    // the second database stops answering
    DB::connection('admin')->beforeExecuting(function (string $query): void {
        if (str_contains($query, 'information_schema')) {
            throw new RuntimeException('database down');
        }
    });

    expect(fn () => app(UnusedFiles::class)->find())->toThrow(Exception::class);
});

it('lets only the mother admin download the database backup', function (string $kind) {
    $admin = $kind === 'full access' ? Admin::factory()->fullAccess()->create() : Admin::factory()->withPermissions(['configuration'])->create();
    $this->mock(DatabaseBackupService::class)->shouldNotReceive('createZipArchive');

    $this->actingAs($admin, 'admin')->get('/admin/configuration/backup')->assertForbidden();
})->with(['full access', 'configuration permission']);

it('gives the mother admin the database backup', function () {
    $zip = tempnam(sys_get_temp_dir(), 'backup');
    file_put_contents($zip, 'zip');
    $this->mock(DatabaseBackupService::class)->shouldReceive('createZipArchive')->once()->andReturn($zip);

    $this->actingAs($this->mother, 'admin')->get('/admin/configuration/backup')->assertOk()->assertDownload(basename($zip));
});

function agencyValues(array $changed = []): array
{
    return collect(AgencySettings::FIELDS)->keys()
        ->mapWithKeys(fn (string $key): array => [str_replace('.', '_', $key) => $changed[$key] ?? AgencySettings::int($key)])->all();
}

it('lets only a Super Admin change privacy and money settings', function (string $key) {
    $admin = Admin::factory()->withPermissions(['configuration'])->create();
    $old = AgencySettings::int($key);
    $new = $old === 0 ? 1 : 0;
    $new = $key === 'finance.year_starts_month' ? 7 : $new;

    // refused as a whole: the ordinary setting sent with it is not saved either
    $this->actingAs($admin, 'admin')
        ->put('/admin/configuration/agency', ['values' => agencyValues([$key => $new, 'projects.pm_capacity' => 9])])
        ->assertForbidden();

    expect(AgencySettings::int($key))->toBe($old)->and(AgencySettings::int('projects.pm_capacity'))->not->toBe(9);
})->with(AgencySettings::SUPER_ADMIN_ONLY);

it('still lets the configuration permission change the other settings, and a Super Admin change all', function () {
    $this->actingAs(Admin::factory()->withPermissions(['configuration'])->create(), 'admin')
        ->put('/admin/configuration/agency', ['values' => agencyValues(['projects.pm_capacity' => 9])])
        ->assertSessionHas('success');
    expect(AgencySettings::int('projects.pm_capacity'))->toBe(9);

    $this->app['auth']->forgetGuards();
    $this->flushSession();

    $this->actingAs(Admin::factory()->fullAccess()->create(), 'admin')
        ->put('/admin/configuration/agency', ['values' => agencyValues(['privacy.hide_birth' => 1])])
        ->assertSessionHas('success');
    expect(AgencySettings::int('privacy.hide_birth'))->toBe(1);
});

it('asks for the password again before settings, reason rules or logs are changed', function (string $method, string $url) {
    config(['security.confirm_sensitive' => true]);

    $this->actingAs($this->mother, 'admin')->call($method, $url)->assertRedirect('/screen/confirm-password');
})->with([
    ['PUT', '/admin/configuration/agency'],
    ['PUT', '/screen/reasons'],
    ['DELETE', '/admin/application-log/entries'],
    ['DELETE', '/admin/application-log'],
]);

it('asks for the password again before the database backup is handed over', function () {
    config(['security.confirm_sensitive' => true]);
    $zip = tempnam(sys_get_temp_dir(), 'backup');
    file_put_contents($zip, 'zip');
    $this->mock(DatabaseBackupService::class)->shouldReceive('createZipArchive')->once()->andReturn($zip);
    $this->actingAs($this->mother, 'admin');
    $exports = fn (): int => DB::connection('admin')->table('audit_logs')->where('action', 'exported')->count();

    // the button (fetched in the background) is told to ask; a plain visit goes to the password page
    $this->get('/admin/configuration/backup', ['X-Requested-With' => 'XMLHttpRequest', 'Accept' => 'application/json'])->assertStatus(423)->assertJson(['password_confirmation_required' => true]);
    $this->flushHeaders()->get('/admin/configuration/backup')->assertRedirect('/screen/confirm-password');
    expect($exports())->toBe(0);

    $this->withSession(['password_confirmed_for_'.$this->mother->id => now()->getTimestamp()])
        ->get('/admin/configuration/backup')->assertOk()->assertDownload(basename($zip));
    expect($exports())->toBe(1);
});
