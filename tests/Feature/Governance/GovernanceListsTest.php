<?php

use App\Models\Admin;
use App\Models\EditPermission;
use Illuminate\Support\Facades\DB;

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
