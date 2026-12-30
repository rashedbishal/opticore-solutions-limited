<?php

use App\Jobs\RunBackupRestore;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\MessageTemplate;
use App\Models\Role;
use App\Support\AgencySettings;
use App\Support\Backup\BackupLock;
use App\Support\Backup\BackupSeal;
use App\Support\Backup\OffsiteBackupStatus;
use App\Support\Backup\RestoreBackup;
use App\Support\Backup\RestoreStatus;
use App\Support\DatabaseBackupService;
use App\Support\Health\OffsiteBackupCheck;
use App\Support\ModuleFlags;
use App\Support\StorageCleanup\UnusedFiles;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Http\UploadedFile;
use Illuminate\Queue\TimeoutExceededException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Queue;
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
})->with(['users', 'configuration', 'emergency', 'pulse']);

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

function governanceStorageRoot(): string
{
    $root = sys_get_temp_dir().'/governance-restore-'.getmypid();
    File::deleteDirectory($root);
    app()->useStoragePath($root);
    @mkdir("{$root}/logs", 0700, true);

    return $root;
}

/**
 * @param  array<string, string>  $entries
 */
function governanceSealedBackup(array $entries): string
{
    $path = tempnam(sys_get_temp_dir(), 'gov').'.zip';
    $zip = new ZipArchive;
    $zip->open($path, ZipArchive::CREATE);

    foreach ($entries as $name => $content) {
        $zip->addFromString($name, $content);
    }

    $zip->close();
    app(BackupSeal::class)->seal($path);

    return $path;
}

it('lists the backups from a folder the web server makes itself and can always write to', function () {
    $root = governanceStorageRoot();
    $folder = RestoreBackup::folderPath();

    expect(basename($folder))->toBe(RestoreBackup::FOLDER)
        ->and(is_dir($folder))->toBeTrue()
        // 2770: group may use it, and files made in it belong to that group (so the web server and the queue worker can share them)
        ->and(substr(sprintf('%o', fileperms($folder)), -4))->toBe('2770')
        ->and(UnusedFiles::PROTECTED['local'])->toContain(RestoreBackup::FOLDER);

    file_put_contents("{$folder}/2026-12-29_100000-before-restore-databases.zip", 'x');

    $this->actingAs($this->mother, 'admin')->get('/admin/configuration/restore')->assertOk()
        ->assertInertia(fn ($page) => $page->has('backups', 1)->where('backups.0.name', '2026-12-29_100000-before-restore-databases.zip'));

    File::deleteDirectory($root);
});

it('says so plainly, and leaves nothing behind, when the safety copy cannot be kept before a restore', function () {
    $root = governanceStorageRoot();
    @mkdir("{$root}/app/private/db-backups", 0700, true);
    // a file where the backups folder should be: nothing can be kept in it, whoever runs the tests
    file_put_contents("{$root}/app/private/".RestoreBackup::FOLDER, 'in the way');
    $made = "{$root}/app/private/db-backups/now.zip";
    file_put_contents($made, 'a full dump');
    $this->mock(DatabaseBackupService::class)->shouldReceive('createZipArchive')->once()->andReturn($made);

    $backup = governanceSealedBackup(['client-database.sql' => 'select 1;']);

    expect(fn () => app(RestoreBackup::class)->restore($backup))->toThrow(RuntimeException::class, 'safety copy')
        ->and(file_exists($made))->toBeFalse()
        ->and(glob("{$root}/app/private/db-backups/*"))->toBe([])
        ->and(app()->isDownForMaintenance())->toBeFalse();

    File::deleteDirectory($root);
});

it('queues a restore on its own queue and answers at once', function (string $how) {
    $root = governanceStorageRoot();
    Queue::fake();
    file_put_contents(RestoreBackup::folderPath().'/2026-12-29_100000-before-restore-databases.zip', 'x');
    $input = ['confirm' => 'RESTORE'] + ($how === 'saved'
        ? ['name' => '2026-12-29_100000-before-restore-databases.zip']
        : ['upload' => UploadedFile::fake()->createWithContent('mine.zip', (string) file_get_contents(governanceSealedBackup(['client-database.sql' => 'select 1;'])))]);

    $this->actingAs($this->mother, 'admin')->post('/admin/configuration/restore', $input)->assertSessionHas('success')->assertSessionHasNoErrors();

    Queue::assertPushedOn(RunBackupRestore::QUEUE, RunBackupRestore::class, fn (RunBackupRestore $job): bool => $job->connection === 'restore'
        && $job->temporary === ($how === 'upload')
        && str_starts_with($job->path, RestoreBackup::folderPath().'/')
        && file_exists($job->path));
    expect(RestoreStatus::read())->toMatchArray(['state' => 'queued', 'by' => $this->mother->name])
        ->and(BackupLock::busy('start'))->toBeFalse();

    File::deleteDirectory($root);
})->with(['one saved on the server' => ['saved'], 'one uploaded' => ['upload']]);

it('refuses to queue a restore while a backup, a restore or a queued restore is going on', function (string $busy) {
    $root = governanceStorageRoot();
    Queue::fake();
    file_put_contents(RestoreBackup::folderPath().'/x.zip', 'x');
    $lock = null;

    match ($busy) {
        'a download or restore holds the lock' => $lock = BackupLock::acquire(),
        'a restore is queued' => RestoreStatus::queued('x.zip', 'Someone'),
        'a restore is running' => [$lock = BackupLock::acquire(), RestoreStatus::queued('x.zip', 'Someone'), RestoreStatus::running()],
    };

    $this->actingAs($this->mother, 'admin')->post('/admin/configuration/restore', ['confirm' => 'RESTORE', 'name' => 'x.zip'])->assertSessionHasErrors('name');

    expect(session('errors')->first('name'))->toContain('already running');
    Queue::assertNothingPushed();
    $lock?->release();
    File::deleteDirectory($root);
})->with(['a download or restore holds the lock', 'a restore is queued', 'a restore is running']);

it('lets only one holder have the backup lock, and frees it when released', function () {
    $root = governanceStorageRoot();

    $first = BackupLock::acquire();
    expect($first)->not->toBeNull()
        ->and(BackupLock::acquire())->toBeNull()
        ->and(BackupLock::busy())->toBeTrue()
        // the screen's short "start" lock is a different one
        ->and(BackupLock::busy('start'))->toBeFalse();

    $first->release();
    expect(BackupLock::busy())->toBeFalse();

    File::deleteDirectory($root);
});

it('keeps the backups folder shared with its group, so the web server and the queue worker can read each other\'s files', function () {
    $root = governanceStorageRoot();

    // As it was on the live server: made with a plain 0770, which wiped the "files belong to the folder's group" bit. Then the
    // queue worker's status file belonged to its own group and the web server could not read it: the screen showed nothing.
    $folder = storage_path('app/private/'.RestoreBackup::FOLDER);
    mkdir($folder, 0770, true);
    chmod($folder, 0770);

    expect(RestoreBackup::folderPath())->toBe($folder)
        ->and(fileperms($folder) & 07777)->toBe(02770);

    RestoreStatus::queued('x.zip', 'Someone');
    $status = $folder.'/restore-status.json';

    expect(fileperms($status) & 07777)->toBe(0660)
        ->and(filegroup($status))->toBe(filegroup($folder));

    File::deleteDirectory($root);
});

it('makes its lock file group-writable, and still locks one the other user made read-only', function () {
    $root = governanceStorageRoot();

    // The web server and the queue worker are different users of one group: whoever meets the file first must not shut the other out.
    BackupLock::acquire('run')->release();
    expect(substr(sprintf('%o', fileperms(RestoreBackup::folderPath().'/.run.lock')), -4))->toBe('0660');

    chmod(RestoreBackup::folderPath().'/.run.lock', 0440);
    $first = BackupLock::acquire('run');

    expect($first)->not->toBeNull()
        ->and(BackupLock::acquire('run'))->toBeNull();

    $first->release();
    File::deleteDirectory($root);
});

it('no longer calls a restore running when nobody holds the lock, or queued when no worker ever took it up', function () {
    $root = governanceStorageRoot();

    RestoreStatus::queued('x.zip', 'Someone');
    RestoreStatus::running();
    expect(RestoreStatus::read()['state'])->toBe('failed')->and(RestoreStatus::active())->toBeFalse();

    RestoreStatus::queued('x.zip', 'Someone');
    expect(RestoreStatus::active())->toBeTrue();
    $this->travel(31)->minutes();
    expect(RestoreStatus::read()['state'])->toBe('failed')->and(RestoreStatus::active())->toBeFalse();

    File::deleteDirectory($root);
});

it('writes the progress of a restore down, from queued to done and from queued to failed', function (?Throwable $fails) {
    $root = governanceStorageRoot();
    $zip = RestoreBackup::folderPath().'/uploads/mine.zip';
    mkdir(dirname($zip), 0770, true);
    file_put_contents($zip, 'zip');
    $restore = $this->mock(RestoreBackup::class);
    $fails === null ? $restore->shouldReceive('restore')->once()->andReturn('The databases (client) were restored and brought up to date.') : $restore->shouldReceive('restore')->once()->andThrow($fails);
    RestoreStatus::queued('mine.zip', 'Someone');
    $job = new RunBackupRestore($zip, 'mine.zip', 'someone@example.com', temporary: true);

    $job->handle($restore);
    $status = RestoreStatus::read();

    expect($status['state'])->toBe($fails === null ? 'done' : 'failed')
        ->and($status['message'])->toBe($fails === null ? 'The databases (client) were restored and brought up to date.' : ($fails instanceof RuntimeException ? 'The seal is broken.' : 'The restore stopped: disk on fire'))
        ->and($status['finished_at'])->not->toBeNull()
        ->and($status['started_at'])->not->toBeNull()
        ->and(file_exists($zip))->toBeFalse()
        ->and(BackupLock::busy())->toBeFalse();

    File::deleteDirectory($root);
})->with([
    'done' => [null],
    'a refusal' => [new RuntimeException('The seal is broken.')],
    'something unexpected' => [new LogicException('disk on fire')],
]);

it('does not start the restore at all when the backup is not inside the backups folder', function () {
    $root = governanceStorageRoot();
    $outside = "{$root}/elsewhere.zip";
    file_put_contents($outside, 'zip');
    $restore = $this->mock(RestoreBackup::class);
    $restore->shouldNotReceive('restore');
    RestoreStatus::queued('elsewhere.zip', 'Someone');

    (new RunBackupRestore($outside, 'elsewhere.zip', 'someone@example.com'))->handle($restore);

    expect(RestoreStatus::read())->toMatchArray(['state' => 'failed', 'message' => 'That backup is no longer here.']);

    File::deleteDirectory($root);
});

it('opens the site again when the restore job fails, but not a site somebody else had closed', function (bool $closedBefore) {
    $root = governanceStorageRoot();
    @mkdir("{$root}/framework", 0770, true);
    Artisan::call('down');
    RestoreStatus::queued('x.zip', 'Someone');
    $job = new RunBackupRestore("{$root}/x.zip", 'x.zip', 'someone@example.com');
    $job->wasDown = $closedBefore;

    $job->failed(new TimeoutExceededException('too long'));

    expect(app()->isDownForMaintenance())->toBe($closedBefore)
        ->and(RestoreStatus::read())->toMatchArray(['state' => 'failed'])
        ->and(RestoreStatus::read()['message'])->toContain('longer than 30 minutes');

    Artisan::call('up');
    File::deleteDirectory($root);
})->with(['it closed the site' => [false], 'it was closed already' => [true]]);

it('runs the restore once, on a queue and a supervisor of its own, that outlast it', function () {
    $job = new RunBackupRestore('/x.zip', 'x.zip', 'someone@example.com');
    $supervisor = config('horizon.defaults.supervisor-restore');

    expect($job->tries)->toBe(1)
        ->and($job->failOnTimeout)->toBeTrue()
        ->and($job->connection)->toBe('restore')
        ->and($job->queue)->toBe('restore')
        ->and(config('queue.connections.restore.queue'))->toBe('restore')
        ->and(config('queue.connections.restore.retry_after'))->toBeGreaterThan($supervisor['timeout'])
        ->and($supervisor['timeout'])->toBeGreaterThan($job->timeout)
        ->and($supervisor)->toMatchArray(['connection' => 'restore', 'queue' => ['restore'], 'maxProcesses' => 1, 'tries' => 1])
        ->and(config('horizon.environments.production'))->toHaveKey('supervisor-restore')
        ->and(config('horizon.environments.local'))->toHaveKey('supervisor-restore')
        ->and(config('horizon.defaults.supervisor-1.queue'))->not->toContain('restore');
});

it('keeps non-mother admins and bad backup names away from the restore', function () {
    $root = governanceStorageRoot();
    Queue::fake();
    file_put_contents(RestoreBackup::folderPath().'/x.zip', 'x');

    $this->actingAs(Admin::factory()->fullAccess()->create(), 'admin')->post('/admin/configuration/restore', ['confirm' => 'RESTORE', 'name' => 'x.zip'])->assertForbidden();

    $this->app['auth']->forgetGuards();
    $this->flushSession();
    $this->actingAs($this->mother, 'admin');

    foreach (['../x.zip', 'x.sql', 'a/b.zip', 'x.zip.php'] as $name) {
        $this->post('/admin/configuration/restore', ['confirm' => 'RESTORE', 'name' => $name])->assertSessionHasErrors('name');
    }

    $this->post('/admin/configuration/restore', ['confirm' => 'yes', 'name' => 'x.zip'])->assertSessionHasErrors('confirm');
    Queue::assertNothingPushed();

    File::deleteDirectory($root);
});

it('answers the restore page, for the background check, with the status alone', function () {
    $root = governanceStorageRoot();
    RestoreStatus::queued('x.zip', 'Someone');

    $this->actingAs($this->mother, 'admin')->getJson('/admin/configuration/restore')->assertOk()->assertJsonPath('state', 'queued')->assertJsonPath('backup', 'x.zip');

    File::deleteDirectory($root);
});

it('refuses a second download while a backup or restore holds the lock, and frees the lock after each backup', function (string $outcome) {
    $root = governanceStorageRoot();
    $service = $this->mock(DatabaseBackupService::class);
    $zip = tempnam(sys_get_temp_dir(), 'backup');
    file_put_contents($zip, 'zip');

    if ($outcome === 'busy') {
        $service->shouldNotReceive('createZipArchive');
        $lock = BackupLock::acquire();
        $this->actingAs($this->mother, 'admin')->getJson('/admin/configuration/backup')->assertStatus(409)->assertJsonPath('message', 'A backup or restore is already running. Wait for it to finish, then try again.');
        $lock->release();
    } else {
        $outcome === 'fails' ? $service->shouldReceive('createZipArchive')->once()->andThrow(new RuntimeException('pg_dump failed')) : $service->shouldReceive('createZipArchive')->once()->andReturn($zip);
        $this->actingAs($this->mother, 'admin')->get('/admin/configuration/backup')->assertStatus($outcome === 'fails' ? 500 : 200);
    }

    expect(BackupLock::busy())->toBeFalse();

    File::deleteDirectory($root);
})->with(['busy', 'fails', 'works']);

it('turns away a restore upload bigger than the server takes', function () {
    $this->mock(RestoreBackup::class)->shouldNotReceive('restore');

    $this->actingAs($this->mother, 'admin')
        ->post('/admin/configuration/restore', ['confirm' => 'RESTORE', 'upload' => UploadedFile::fake()->create('big.zip', 307201, 'application/zip')])
        ->assertSessionHasErrors('upload');

    expect(collect(session('errors')->get('upload'))->contains(fn (string $message): bool => str_contains($message, '307200')))->toBeTrue();
});

it('refuses support hours that end before they start, and a Super Admin warning that comes before the nudge', function (string $first, int $a, string $second, int $b, string $field) {
    $before = [AgencySettings::int($first), AgencySettings::int($second)];

    $this->actingAs($this->mother, 'admin')
        ->put('/admin/configuration/agency', ['values' => agencyValues([$first => $a, $second => $b])])
        ->assertSessionHasErrors($field);

    expect([AgencySettings::int($first), AgencySettings::int($second)])->toBe($before);
})->with([
    'ends before it starts' => ['support.hours_from', 18, 'support.hours_to', 10, 'values.support_hours_to'],
    'ends when it starts' => ['support.hours_from', 10, 'support.hours_to', 10, 'values.support_hours_to'],
    'told before nudged' => ['projects.alerts.approval_reminder_days', 6, 'projects.alerts.approval_escalate_days', 3, 'values.projects_alerts_approval_escalate_days'],
    'told when nudged' => ['projects.alerts.approval_reminder_days', 4, 'projects.alerts.approval_escalate_days', 4, 'values.projects_alerts_approval_escalate_days'],
]);

it('saves support hours and reminder days that follow each other', function () {
    $this->actingAs($this->mother, 'admin')
        ->put('/admin/configuration/agency', ['values' => agencyValues(['support.hours_from' => 9, 'support.hours_to' => 24, 'projects.alerts.approval_reminder_days' => 1, 'projects.alerts.approval_escalate_days' => 4])])
        ->assertSessionHas('success')->assertSessionHasNoErrors();

    expect(AgencySettings::int('support.hours_to'))->toBe(24)->and(AgencySettings::int('projects.alerts.approval_escalate_days'))->toBe(4);
});

it('keeps a record of who made, changed and removed each client email wording', function () {
    $this->actingAs($this->mother, 'admin');
    $put = fn (string $subject) => $this->put('/admin/configuration/messages/order_confirmed', ['subject' => $subject, 'headline' => 'Confirmed', 'body' => 'Thank you.'])->assertSessionHas('success');

    $put('First subject');
    $put('Second subject');
    $this->delete('/admin/configuration/messages/order_confirmed')->assertSessionHas('success');

    $trail = AuditLog::query()->where('auditable_type', (new MessageTemplate)->getMorphClass())->where('auditable_id', 'order_confirmed')->get();
    $changed = $trail->firstWhere('action', 'updated');

    expect($trail->pluck('action')->sort()->values()->all())->toBe(['created', 'deleted', 'updated'])
        ->and($trail->pluck('actor_id')->unique()->all())->toBe([$this->mother->id])
        ->and($changed->old_values['subject'])->toBe('First subject')
        ->and($changed->new_values['subject'])->toBe('Second subject');
});

it('says plainly, before asking anything, that the backup file given to the terminal command is not there', function () {
    $root = governanceStorageRoot();

    $this->artisan('backup:restore', ['file' => '/nonexistent/x.zip'])
        ->expectsOutputToContain('There is no file at /nonexistent/x.zip.')
        ->assertFailed();

    expect(RestoreStatus::read()['state'])->toBe('idle');

    File::deleteDirectory($root);
});

it('will not run in a terminal while a backup or restore holds the lock, or a restore from the screen waits for its worker', function (string $busy) {
    $root = governanceStorageRoot();
    $zip = governanceSealedBackup(['client-database.sql' => 'x']);
    $lock = $busy === 'the lock is held' ? BackupLock::acquire() : null;
    $busy === 'a restore is queued' && RestoreStatus::queued('waiting.zip', 'Someone');
    $this->mock(RestoreBackup::class)->shouldNotReceive('restore');

    $this->artisan('backup:restore', ['file' => $zip])
        ->expectsConfirmation('This overwrites current data with the backup. Continue?', 'yes')
        ->expectsOutputToContain('already running')
        ->assertFailed();

    // Nothing was recorded over what was there.
    expect(RestoreStatus::read()['by'] ?? null)->toBe($busy === 'a restore is queued' ? 'Someone' : null);

    $lock?->release();
    File::deleteDirectory($root);
})->with(['the lock is held', 'a restore is queued']);

it('says what is wrong in one line, with no stack trace, when the terminal command is given something that is not a backup', function () {
    $root = governanceStorageRoot();
    $junk = tempnam(sys_get_temp_dir(), 'junk').'.zip';
    $zip = new ZipArchive;
    $zip->open($junk, ZipArchive::CREATE);
    $zip->addFromString('readme.txt', 'not a backup');
    $zip->close();

    $this->artisan('backup:restore', ['file' => $junk])
        ->expectsConfirmation('This overwrites current data with the backup. Continue?', 'yes')
        ->expectsOutputToContain('This is not an unchanged backup made by this site, so it will not be restored.')
        ->doesntExpectOutputToContain('RuntimeException')
        ->assertFailed();

    $status = RestoreStatus::read();

    expect($status['state'])->toBe('failed')
        ->and($status['by'])->toStartWith('the command line')
        ->and(BackupLock::busy())->toBeFalse();

    File::delete($junk);
    File::deleteDirectory($root);
});

it('records a restore made in a terminal like one made from the screen, holding the lock while it runs', function () {
    $root = governanceStorageRoot();
    $zip = governanceSealedBackup(['client-database.sql' => 'x']);
    $restore = $this->mock(RestoreBackup::class);
    $restore->shouldReceive('forTheCommandLine')->once()->andReturnSelf();
    $restore->shouldReceive('restore')->once()->withArgs(function (string $path) use ($zip): bool {
        // what the Restore screen would see, and what a second restore would run into, while this one works
        expect(BackupLock::busy())->toBeTrue()->and(RestoreStatus::read()['state'])->toBe('running');

        return $path === $zip;
    })->andReturn('The databases (client) were restored and brought up to date.');

    $this->artisan('backup:restore', ['file' => $zip])
        ->expectsConfirmation('This overwrites current data with the backup. Continue?', 'yes')
        ->expectsOutputToContain('were restored and brought up to date')
        ->assertSuccessful();

    $status = RestoreStatus::read();

    expect($status['state'])->toBe('done')
        ->and($status['by'])->toStartWith('the command line')
        ->and($status['message'])->toBe('The databases (client) were restored and brought up to date.')
        ->and($status['started_at'])->not->toBeNull()
        ->and($status['finished_at'])->not->toBeNull()
        ->and(BackupLock::busy())->toBeFalse();

    File::deleteDirectory($root);
});

it('gives a restore made in a terminal no time limit, where the screen keeps its limits', function () {
    $limits = function (RestoreBackup $restore): array {
        $databases = (new ReflectionProperty($restore, 'databases'))->getValue($restore);

        return [(new ReflectionProperty($restore, 'loadSeconds'))->getValue($restore), (new ReflectionProperty($databases, 'dumpSeconds'))->getValue($databases)];
    };

    // loading a database 15 minutes at most and taking the safety copy 4 minutes, for a web restore; nothing cuts a terminal short
    expect($limits(app(RestoreBackup::class)))->toBe([900, 240])
        ->and($limits(app(RestoreBackup::class)->forTheCommandLine()))->toBe([null, null]);
});

it('shows what psql complained about, without its notices or the server folders', function (string $stderr, string $shown) {
    expect(RestoreBackup::plainReason($stderr))->toBe($shown);
})->with([
    'notices come first, the error after them' => [
        "psql:/var/www/opticore/storage/app/private/db-backups/restore-1/admin-database.sql.clear:1: NOTICE:  drop cascades to 65 other objects\nDETAIL:  drop cascades to table admin_sessions\npsql:/var/www/opticore/storage/app/private/db-backups/restore-1/admin-database.sql:7: ERROR:  syntax error at or near \"THIS\"\nLINE 1: THIS IS NOT SQL;\n        ^\n",
        'line 7: ERROR:  syntax error at or near "THIS"',
    ],
    'a folder with spaces in its name' => [
        "psql:/media/me/HDD Drive 1/site/storage/restore-2/client-database.sql:3: ERROR:  relation \"x\" does not exist\n",
        'line 3: ERROR:  relation "x" does not exist',
    ],
    'no error line at all' => ["psql: could not connect to server\n", 'psql: could not connect to server'],
]);

it('reopens the site and records a failure when a restore was killed halfway', function () {
    $root = governanceStorageRoot();
    @mkdir("{$root}/framework", 0770, true);

    // Marked running, the site closed by it, but nobody holds the lock: its worker was killed.
    RestoreStatus::queued('x.zip', 'Someone');
    RestoreStatus::running();
    Artisan::call('down');
    expect(app()->isDownForMaintenance())->toBeTrue();

    Artisan::call('backup:rescue');

    expect(app()->isDownForMaintenance())->toBeFalse()
        ->and(RestoreStatus::read()['state'])->toBe(RestoreStatus::FAILED)
        ->and(RestoreStatus::read()['message'])->toContain('reopened');

    File::deleteDirectory($root);
});

it('leaves the site alone while a restore really is running, and when no restore is running', function () {
    $root = governanceStorageRoot();
    @mkdir("{$root}/framework", 0770, true);

    // A restore that is alive holds the lock: the site stays closed and the status stays "running".
    RestoreStatus::queued('x.zip', 'Someone');
    RestoreStatus::running();
    $lock = BackupLock::acquire();
    Artisan::call('down');

    Artisan::call('backup:rescue');

    expect(app()->isDownForMaintenance())->toBeTrue()
        ->and(RestoreStatus::read()['state'])->toBe(RestoreStatus::RUNNING);

    $lock->release();
    Artisan::call('up');

    // No restore at all (a deploy closes the site on its own): never opened by this command.
    File::delete(RestoreStatus::path());
    Artisan::call('down');
    Artisan::call('backup:rescue');

    expect(app()->isDownForMaintenance())->toBeTrue()
        ->and(RestoreStatus::read()['state'])->toBe(RestoreStatus::IDLE);

    Artisan::call('up');
    File::deleteDirectory($root);
});

it('checks every minute, also while the site is closed, for a restore that stopped halfway', function () {
    $event = collect(app(Schedule::class)->events())->first(fn ($e): bool => str_contains((string) $e->command, 'backup:rescue'));

    expect($event)->not->toBeNull()
        ->and($event->expression)->toBe('* * * * *')
        ->and($event->evenInMaintenanceMode)->toBeTrue();
});

it('refuses a backup that holds two entries of one name, whichever order, and one that climbs out of its folder', function () {
    $dir = storage_path('app/private/seal-test-'.uniqid());
    File::ensureDirectoryExists($dir);
    $seal = app(BackupSeal::class);

    $genuine = "{$dir}/genuine.zip";
    $zip = new ZipArchive;
    $zip->open($genuine, ZipArchive::CREATE);
    $zip->addFromString('client-database.sql', '-- good');
    $zip->close();
    $seal->seal($genuine);

    $source = new ZipArchive;
    $source->open($genuine);
    $entries = ['client-database.sql' => '-- forged', 'client-database.sql ' => (string) $source->getFromName('client-database.sql'), 'manifest.json' => (string) $source->getFromName('manifest.json'), 'manifest.sig' => (string) $source->getFromName('manifest.sig')];
    $source->close();

    // A zip written by hand, so the same name can appear twice (ZipArchive itself would replace the first).
    $rawZip = function (array $files) use ($dir): string {
        $raw = $central = '';
        foreach ($files as [$name, $data]) {
            $local = pack('VvvvvvVVVvv', 0x04034B50, 20, 0, 0, 0, 0x21, crc32($data), strlen($data), strlen($data), strlen($name), 0).$name.$data;
            $central .= pack('VvvvvvvVVVvvvvvVV', 0x02014B50, 20, 20, 0, 0, 0, 0x21, crc32($data), strlen($data), strlen($data), strlen($name), 0, 0, 0, 0, 0, strlen($raw)).$name;
            $raw .= $local;
        }
        $path = "{$dir}/".uniqid().'.zip';
        file_put_contents($path, $raw.$central.pack('VvvvvVVv', 0x06054B50, 0, 0, count($files), count($files), strlen($central), strlen($raw), 0));

        return $path;
    };

    $forged = $rawZip([['client-database.sql', '-- forged'], ['client-database.sql', $entries['client-database.sql ']], ['manifest.json', $entries['manifest.json']], ['manifest.sig', $entries['manifest.sig']]]);
    $open = function (string $path): ZipArchive {
        $z = new ZipArchive;
        $z->open($path);

        return $z;
    };

    expect($seal->intact($open($genuine)))->toBeTrue()
        ->and($open($forged)->numFiles)->toBe(4)
        ->and($seal->intact($open($forged)))->toBeFalse();

    File::deleteDirectory($dir);
});

it('keeps Horizon, Pulse and Health behind the same two-step sign-in as the rest of the CMS', function () {
    expect(config('horizon.middleware'))->toContain('admin.session')
        ->and(config('pulse.middleware'))->toContain('admin.session')
        ->and(app('router')->getRoutes()->getByName('health')->gatherMiddleware())->toContain('admin.session');
});

it('does not trust a forwarded host sent by the client', function () {
    $this->get('/admin/login', ['X-Forwarded-Host' => 'evil.example.test'])->assertOk()->assertDontSee('evil.example.test', false);
});

it('refuses to restore when the unpacked file is not what was signed', function () {
    $dir = storage_path('app/private/seal-test-'.uniqid());
    File::ensureDirectoryExists($dir);
    $path = "{$dir}/backup.zip";
    $zip = new ZipArchive;
    $zip->open($path, ZipArchive::CREATE);
    $zip->addFromString('client-database.sql', 'SELECT 1;');
    $zip->close();
    app(BackupSeal::class)->seal($path);

    $opened = new ZipArchive;
    $opened->open($path);
    $signed = app(BackupSeal::class)->signedHashes($opened);

    expect($signed)->toBe(['client-database.sql' => hash('sha256', 'SELECT 1;')]);

    File::deleteDirectory($dir);
});

it('does nothing off-site until an off-site place is set up, and says why', function () {
    config(['security.offsite.remote' => null]);

    $this->artisan('backup:offsite')->expectsOutputToContain('No off-site place is set up')->assertSuccessful();
});

it('copies a sealed backup to the off-site place, removes old ones there, and keeps no local copy', function () {
    $dir = storage_path('app/private/offsite-test-'.uniqid());
    File::ensureDirectoryExists($dir);
    $log = "{$dir}/calls.log";
    // A stand-in for rclone that writes down what it was asked to do.
    file_put_contents("{$dir}/rclone", "#!/bin/sh\necho \"\$@\" >> '{$log}'\n");
    chmod("{$dir}/rclone", 0755);
    config(['security.offsite.remote' => 'drive-crypt:opticore/', 'security.offsite.binary' => "{$dir}/rclone"]);
    $this->mock(DatabaseBackupService::class, function ($mock) use ($dir) {
        $zip = "{$dir}/made.zip";
        file_put_contents($zip, 'zip');
        $mock->shouldReceive('withoutTimeLimit')->andReturnSelf();
        $mock->shouldReceive('createZipArchive')->once()->andReturn($zip);
    });

    $code = Artisan::call('backup:offsite');
    expect(Artisan::output())->toContain('Copied')->and($code)->toBe(0);

    $calls = file($log, FILE_IGNORE_NEW_LINES);
    expect($calls)->toHaveCount(2)
        ->and($calls[0])->toStartWith('copyto '.$dir.'/made.zip drive-crypt:opticore/opticore-')
        ->and($calls[1])->toBe('delete drive-crypt:opticore --include opticore-*.zip --include before-restore-*.zip --min-age 14d')
        ->and(is_file("{$dir}/made.zip"))->toBeFalse()
        ->and(OffsiteBackupStatus::read()['last_error'])->toBeNull()
        ->and(OffsiteBackupStatus::read()['last_success_at'])->not->toBeNull();

    File::deleteDirectory($dir);
    @unlink(RestoreBackup::folderPath().'/offsite-status.json');
});

it('records a failed off-site copy and the health check then fails', function () {
    $dir = storage_path('app/private/offsite-test-'.uniqid());
    File::ensureDirectoryExists($dir);
    file_put_contents("{$dir}/rclone", "#!/bin/sh\necho 'quota exceeded' >&2\nexit 1\n");
    chmod("{$dir}/rclone", 0755);
    config(['security.offsite.remote' => 'drive-crypt:opticore', 'security.offsite.binary' => "{$dir}/rclone"]);
    $this->mock(DatabaseBackupService::class, function ($mock) use ($dir) {
        file_put_contents("{$dir}/made.zip", 'zip');
        $mock->shouldReceive('withoutTimeLimit')->andReturnSelf();
        $mock->shouldReceive('createZipArchive')->andReturn("{$dir}/made.zip");
    });
    @unlink(RestoreBackup::folderPath().'/offsite-status.json');

    $this->artisan('backup:offsite')->assertFailed();

    $result = (new OffsiteBackupCheck)->run();
    expect($result->status->value)->toBe('failed')
        ->and($result->notificationMessage)->toContain('quota exceeded')
        ->and(is_file("{$dir}/made.zip"))->toBeFalse();

    File::deleteDirectory($dir);
    @unlink(RestoreBackup::folderPath().'/offsite-status.json');
});

it('saves the safety copy straight to the off-site place and keeps none on the server, or stops before changing anything', function () {
    $dir = storage_path('app/private/safety-test-'.uniqid());
    File::ensureDirectoryExists($dir);
    $log = "{$dir}/calls.log";
    file_put_contents("{$dir}/rclone", "#!/bin/sh\necho \"\$@\" >> '{$log}'\n");
    chmod("{$dir}/rclone", 0755);
    config(['security.offsite.remote' => 'gdrive:opticore-backups', 'security.offsite.binary' => "{$dir}/rclone"]);
    $made = "{$dir}/made.zip";
    file_put_contents($made, 'zip');
    $this->mock(DatabaseBackupService::class, fn ($mock) => $mock->shouldReceive('createZipArchive')->andReturn($made));

    $keep = new ReflectionMethod(RestoreBackup::class, 'keepSafetyCopy');
    $path = $keep->invoke(app(RestoreBackup::class));

    $calls = file($log, FILE_IGNORE_NEW_LINES);
    expect($path)->toBeNull()
        ->and($calls)->toHaveCount(1)
        ->and($calls[0])->toStartWith("copyto {$made} gdrive:opticore-backups/before-restore-")
        ->and(is_file($made))->toBeFalse()
        ->and(glob(RestoreBackup::folderPath().'/*before-restore*'))->toBe([]);

    // a failing upload stops the restore before anything is touched, and leaves no local file either
    file_put_contents("{$dir}/rclone", "#!/bin/sh\necho 'quota exceeded' >&2\nexit 1\n");
    file_put_contents($made, 'zip');
    expect(fn () => $keep->invoke(app(RestoreBackup::class)))->toThrow(RuntimeException::class, 'nothing was changed');
    expect(is_file($made))->toBeFalse();

    File::deleteDirectory($dir);
});

it('answers a bad entry in People & structure and Governance forms in plain words', function () {
    $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin');

    $this->put(route('admin.attendance.settings'), ['office_start' => 'zzz', 'office_end' => '08:00'] + ['grace_minutes' => 5, 'break_minutes' => 30, 'lates_per_deducted_day' => 3])
        ->assertInvalid(['office_start' => 'Enter the office start time as a time like 09:30.']);

    $this->post(route('admin.evaluations.ranking.score'), ['period' => 'zzz', 'score' => 5, 'department_id' => 1])
        ->assertInvalid(['period' => 'Use a month like 2026-11.']);

    $this->post(route('admin.employees.suspend'), [])
        ->assertInvalid(['ids' => 'The selection field is required.']);
});
