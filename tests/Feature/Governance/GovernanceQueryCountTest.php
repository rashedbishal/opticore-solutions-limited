<?php

use App\Models\Admin;
use App\Models\EditPermission;
use App\Models\Role;
use App\Models\StorageRecycleItem;
use App\Models\TermsVersion;
use App\Support\Permissions\PermissionCatalogue;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

it('reads each Governance page with the same number of queries, however many rows there are', function () {
    Storage::fake('local');
    Storage::fake('public');
    $mother = Admin::factory()->create(['is_super_admin' => true]);
    $this->actingAs($mother, 'admin');
    PermissionCatalogue::ensure();
    $log = [];
    DB::listen(function ($q) use (&$log) {
        $log[] = $q->sql;
    });

    $i = 0;
    $seed = function (int $n) use (&$i) {
        for ($k = 0; $k < $n; $k++) {
            $i++;
            $a = Admin::factory()->withPermissions(['users', 'clients'])->create(['lead_role' => 'agent']);
            $r = Role::create(['name' => "R$i", 'guard_name' => 'admin']);
            $r->syncPermissions(['users']);
            $a->setCustomRoles(["R$i"]);
            [$s] = staffMember();
            $s->forceFill(['disabled_at' => now(), 'suspension_reason' => 'x', 'locked_at' => now()])->save();
            insertRow('departments', ['name' => "Gone$i", 'deleted_at' => now()]);
            DB::connection('admin')->table('admin_sessions')->insert(['admin_id' => $a->id, 'token_hash' => hash('sha256', "t$i"), 'last_seen_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
            insertRow('edit_permissions', ['requester_admin_id' => $a->id, 'status' => 'pending', 'created_at' => now()], (new EditPermission)->getConnectionName() ?? config('database.default'));
            insertRow('terms_versions', ['version' => $i, 'created_at' => now()], (new TermsVersion)->getConnectionName() ?? config('database.default'));
            insertRow('storage_recycle_items', ['id' => (string) Str::ulid(), 'expires_at' => now()->addDay(), 'original_path' => "x/$i.jpg"], (new StorageRecycleItem)->getConnectionName() ?? config('database.default'));
            Storage::disk('public')->put("zz/$i.txt", 'x');
            touch(Storage::disk('public')->path("zz/$i.txt"), time() - 200000);
        }
    };
    $pages = ['/admin/users', '/admin/users?search=a', '/admin/users/create', '/admin/roles', '/admin/emergency', '/admin/configuration', '/admin/configuration/agency', '/admin/configuration/messages', '/admin/configuration/modules', '/admin/configuration/restore', '/admin/configuration/terms', '/admin/storage-cleanup', '/admin/application-log', '/admin/sections/governance', '/admin/locked-accounts', '/screen/recycle-bin', '/screen/sessions', '/screen/reasons', '/screen/edit-approvals', 'EDIT'];
    $measure = function () use (&$log, $pages) {
        $out = [];
        $first = Admin::query()->where('is_super_admin', false)->value('id');
        foreach ($pages as $p) {
            $url = $p === 'EDIT' ? "/admin/users/$first/edit" : $p;
            $this->get($url);
            $log = [];
            $status = $this->get($url)->status();
            $out[$p] = [$status, count($log), $log];
        }

        return $out;
    };

    $seed(2);
    $before = $measure();
    $seed(10);

    foreach ($measure() as $page => [$status, $queries]) {
        expect($status)->toBe(200, $page)->and($queries)->toBe($before[$page][1], $page);
    }
});

it('searches the database once for the files being recycled, not once for each', function () {
    Storage::fake('local');
    Storage::fake('public');
    $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin');
    $queries = 0;
    DB::listen(function () use (&$queries) {
        $queries++;
    });

    $recycle = function (array $names) use (&$queries): int {
        $files = [];

        foreach ($names as $name) {
            Storage::disk('public')->put("qq/$name.txt", 'x');
            $files[] = ['disk' => 'public', 'path' => "qq/$name.txt"];
        }

        $queries = 0;
        $this->post('/admin/storage-cleanup/recycle', ['files' => $files])->assertSessionHas('success', count($names).' file(s) moved to the recycle bin.');

        return $queries;
    };

    $recycle(['first']); // the first request also sets things up
    $one = $recycle(['a']);
    $five = $recycle(['b', 'c', 'd', 'e', 'f']);

    // only the record of each moved file is extra
    expect($five - $one)->toBe(4);
});

it('empties a recycle bin of more than a thousand files completely', function () {
    Storage::fake('local');
    $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin');

    StorageRecycleItem::query()->insert(array_map(fn (int $n): array => [
        'id' => strtolower((string) Str::ulid()), 'disk' => 'public', 'original_path' => "x/$n.txt", 'bin_path' => "storage-recycle/$n/$n.txt",
        'size' => 1, 'expires_at' => now()->addDay(), 'created_at' => now(), 'updated_at' => now(),
    ], range(1, 1001)));

    $this->delete('/admin/storage-cleanup/bin')->assertSessionHas('success');

    expect(StorageRecycleItem::query()->count())->toBe(0);
});
