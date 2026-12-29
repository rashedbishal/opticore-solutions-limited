<?php

use App\Models\Admin;
use App\Models\EditPermission;
use App\Support\ApplicationLog;
use App\Support\Health\FailedJobsCheck;
use App\Support\Health\SslCertificateExpiryCheck;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Spatie\Health\Facades\Health;

beforeEach(function () {
    $this->mother = Admin::factory()->create(['is_super_admin' => true]);
    $this->actingAs($this->mother, 'admin');
});

function propsOf($test, string $url): array
{
    return $test->get($url)->assertOk()->viewData('page')['props'];
}

it('reaches every deleted record, however old, a page at a time', function () {
    // two kinds, interleaved in time
    foreach (range(1, 60) as $n) {
        insertRow($n % 2 ? 'departments' : 'designations', ['name' => "Gone {$n}", 'deleted_at' => now()->subMinutes($n)]);
    }

    $seen = [];

    foreach ([1, 2, 3] as $page) {
        $props = propsOf($this, "/screen/recycle-bin?page={$page}");
        $seen = [...$seen, ...array_column($props['records'], 'name')];
    }

    // newest first, none twice, none missing
    expect($seen)->toBe(array_map(fn (int $n): string => "Gone {$n}", range(1, 60)))
        ->and($props['pages'])->toBe(['page' => 3, 'last' => 3, 'total' => 60]);

    // a page that no longer exists shows the last one, and an odd value shows the first
    expect(propsOf($this, '/screen/recycle-bin?page=99')['pages']['page'])->toBe(3)
        ->and(propsOf($this, '/screen/recycle-bin?page[]=2')['pages']['page'])->toBe(1);
});

it('shows every signed-in device, a page at a time', function () {
    DB::connection('admin')->table('admin_sessions')->insert(array_map(fn (int $n): array => [
        'admin_id' => $this->mother->id, 'token_hash' => hash('sha256', "t{$n}"), 'last_seen_at' => now()->subMinutes($n), 'created_at' => now(), 'updated_at' => now(),
    ], range(1, 130)));

    $last = propsOf($this, '/screen/sessions?page=6');

    // (this visit is one more sign-in)
    expect($last['pages']['total'])->toBeGreaterThanOrEqual(130)
        ->and($last['pages']['last'])->toBe(6)
        ->and($last['sessions'])->not->toBeEmpty()
        ->and(propsOf($this, '/screen/sessions')['sessions'])->toHaveCount(25);
});

it('puts undecided change requests first and pages the rest', function () {
    $connection = (new EditPermission)->getConnectionName() ?? config('database.default');

    foreach (range(1, 40) as $n) {
        insertRow('edit_permissions', ['requester_admin_id' => 999999, 'summary' => "Change {$n}", 'status' => $n <= 30 ? 'approved' : 'pending', 'created_at' => now()->subMinutes(100 - $n)], $connection);
    }

    $first = propsOf($this, '/screen/edit-approvals');

    expect($first['pages'])->toBe(['page' => 1, 'last' => 2, 'total' => 40])
        ->and(array_column(array_slice($first['requests'], 0, 10), 'summary'))->toBe(array_map(fn (int $n): string => "Change {$n}", range(31, 40)))
        ->and(propsOf($this, '/screen/edit-approvals?page=2')['requests'])->toHaveCount(15);
});

/** A log file of $entries entries (each a header line and one trace line), in a folder that is removed after the test. */
function bigLog(int $entries): ApplicationLog
{
    $path = sys_get_temp_dir().'/gov-log-'.uniqid().'.log';
    $handle = fopen($path, 'wb');
    fwrite($handle, "text before any header\n");

    foreach (range(1, $entries) as $i) {
        $level = ['INFO', 'WARNING', 'ERROR'][$i % 3];
        fwrite($handle, "[2026-11-20 10:00:00] production.{$level}: Entry {$i}\n#0 /app/trace-{$i}.php\n");
    }

    fclose($handle);
    register_shutdown_function(fn () => @unlink($path));

    return new ApplicationLog($path);
}

it('counts a log and cuts out one page of it, newest first, whatever the level or search', function () {
    $log = bigLog(130);
    $messages = fn (array $slice): array => array_column($log->read($slice), 'message');

    // 130 entries plus the loose text before the first header
    expect($log->summary())->toBe(['entries' => 131, 'matches' => 131, 'levels' => ['error' => 43, 'info' => 43, 'unknown' => 1, 'warning' => 44]]);

    $first = $log->slice(null, null, 131, 0, 50);
    $last = $log->slice(null, null, 131, 100, 50);
    expect($messages($first)[0])->toBe('Entry 130')
        ->and(count($first))->toBe(50)
        ->and(array_column($first, 'offset'))->toBe(collect(array_column($first, 'offset'))->sortDesc()->values()->all())
        ->and(count($last))->toBe(31)
        ->and(end($last)['level'])->toBe('unknown');

    // level filter: entries 2, 5, 8 … are errors
    $errors = $log->slice(null, 'error', 43, 0, 50);
    expect(count($errors))->toBe(43)
        ->and(array_unique(array_column($errors, 'level')))->toBe(['error'])
        ->and($messages($errors)[0])->toBe('Entry 128');

    // search inside a stack trace, counted per level
    $found = $log->summary('trace-77');
    expect($found['matches'])->toBe(1)
        ->and($found['entries'])->toBe(131)
        ->and($found['levels']['warning'])->toBe(0)
        ->and($found['levels']['info'])->toBe(0)
        ->and($found['levels']['error'])->toBe(1)
        ->and($messages($log->slice('trace-77', null, 1, 0, 50)))->toBe(['Entry 77'])
        ->and($log->slice(null, null, 131, 131, 50))->toBe([]);
});

it('reads a big log without holding all its entries in memory', function () {
    $peak = function (ApplicationLog $log, int $total): int {
        memory_reset_peak_usage();
        $base = memory_get_usage();
        $log->summary();
        $log->summary('trace-9');
        $log->slice(null, null, $total, 0, 50);

        return memory_get_peak_usage() - $base;
    };

    $small = $peak(bigLog(2_000), 2_001);
    $large = $peak(bigLog(60_000), 60_001);

    // 30 times the entries must not cost 30 times the memory (it used to: ~400 bytes kept for each entry)
    expect($large)->toBeLessThan($small + 1_000_000)->and($large)->toBeLessThan(4_000_000);
});

it('registers the Redis, Horizon, queue, failed-job and certificate checks', function () {
    $names = Health::registeredChecks()->map(fn ($check) => $check->getName())->all();

    expect($names)->toContain('Redis (queues and sessions)', 'Redis (cache)', 'Horizon', 'Queue', 'Failed background tasks', 'SSL certificate')
        // and the schedule feeds them
        ->and(collect(app(Schedule::class)->events())->map(fn ($event) => $event->command)->implode("\n"))
        ->toContain('health:queue-check-heartbeat', 'model:prune', 'queue:prune-failed');
});

it('reports failed background tasks as fine, a warning or a failure by their number', function () {
    $check = FailedJobsCheck::new()->warnWhenMoreThan(1)->failWhenMoreThan(3);
    $status = fn (): string => $check->run()->status->value;

    expect($status())->toBe('ok');

    foreach (range(1, 2) as $i) {
        insertRow('failed_jobs', ['uuid' => "00000000-0000-0000-0000-00000000000{$i}"], config('queue.failed.database'));
    }

    expect($status())->toBe('warning');

    foreach (range(3, 4) as $i) {
        insertRow('failed_jobs', ['uuid' => "00000000-0000-0000-0000-00000000000{$i}"], config('queue.failed.database'));
    }

    expect($status())->toBe('failed');
});

it('warns and fails as the certificate runs out, and reads it from the network only now and then', function (int $daysLeft, string $expected) {
    config(['app.url' => 'https://site.test']);
    Cache::forget('health:ssl-certificate-expiry');
    $reads = 0;
    $check = SslCertificateExpiryCheck::new()->readExpiryUsing(function (string $host) use (&$reads, $daysLeft): int {
        $reads++;

        return time() + $daysLeft * 86400 + 600;
    });

    expect($check->run()->status->value)->toBe($expected);
    $check->run();
    $check->run();

    expect($reads)->toBe(1);
})->with([[60, 'ok'], [21, 'ok'], [20, 'warning'], [7, 'warning'], [6, 'failed'], [-3, 'failed']]);

it('warns when the certificate cannot be read, and checks nothing off https', function () {
    config(['app.url' => 'https://site.test']);
    Cache::forget('health:ssl-certificate-expiry');

    expect(SslCertificateExpiryCheck::new()->readExpiryUsing(fn (): ?int => null)->run()->status->value)->toBe('warning');

    config(['app.url' => 'http://localhost']);
    Cache::forget('health:ssl-certificate-expiry');
    $called = false;

    expect(SslCertificateExpiryCheck::new()->readExpiryUsing(function () use (&$called): ?int {
        $called = true;

        return null;
    })->run()->status->value)->toBe('ok')
        ->and($called)->toBeFalse();
});
