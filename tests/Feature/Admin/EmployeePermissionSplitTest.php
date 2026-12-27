<?php

use App\Models\Admin;
use App\Models\Role;
use App\Support\Permissions\PermissionCatalogue;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    [$this->account, $this->employee] = staffMember(employee: ['full_name' => 'Rina Akter', 'joined_on' => '2025-02-03']);
});

function hrWith(array $permissions): Admin
{
    return Admin::factory()->withPermissions($permissions)->create();
}

it('lets an Employees-only person work on records, letters and documents but not accounts, warnings or leaving', function () {
    $records = hrWith(['employees']);

    foreach (['/admin/employees', "/admin/employees/{$this->employee->id}/edit", '/admin/employees/documents', '/admin/employees/paperwork', '/admin/employee-setup'] as $url) {
        $this->actingAs($records, 'admin')->get($url)->assertOk();
    }

    foreach (['/admin/employees/create', '/admin/employees/discipline', "/admin/employees/{$this->employee->id}/offboarding"] as $url) {
        $this->actingAs($records, 'admin')->get($url)->assertForbidden();
    }
});

it('refuses an Employees-only person to create, suspend or reinstate an account', function () {
    $records = hrWith(['employees']);

    $this->actingAs($records, 'admin')->post('/admin/employees', ['employee_code' => 'X-1'])->assertForbidden();
    $this->actingAs($records, 'admin')->post('/admin/employees/suspend', ['ids' => [$this->employee->id], 'reason' => 'x'])->assertForbidden();
    $this->actingAs($records, 'admin')->post('/admin/employees/reinstate', ['ids' => [$this->employee->id]])->assertForbidden();
    expect($this->account->fresh()->disabled_at)->toBeNull();
});

it('refuses an Employees-only person to write or withdraw a warning or start leaving', function () {
    $records = hrWith(['employees']);

    $this->actingAs($records, 'admin')->post('/admin/employees/discipline', ['employee_id' => $this->employee->id, 'kind' => 'warning', 'subject' => 's', 'details' => 'd', 'issued_on' => now('Asia/Dhaka')->toDateString()])->assertForbidden();
    $this->actingAs($records, 'admin')->post("/admin/employees/{$this->employee->id}/offboarding", ['type' => 'resignation', 'notice_given_on' => now()->toDateString()])->assertForbidden();
    expect(DB::connection('admin')->table('disciplinary_records')->count())->toBe(0);
});

it('lets the accounts permission create and suspend, and nothing about warnings', function () {
    $accounts = hrWith(['employees', 'employees.accounts']);

    $this->actingAs($accounts, 'admin')->get('/admin/employees/create')->assertOk();
    $this->actingAs($accounts, 'admin')->post('/admin/employees/suspend', ['ids' => [$this->employee->id], 'reason' => 'check'])->assertRedirect();
    expect($this->account->fresh()->disabled_at)->not->toBeNull();
    $this->actingAs($accounts, 'admin')->get('/admin/employees/discipline')->assertForbidden();
});

it('lets the warnings and leaving permission handle both, and nothing about accounts', function () {
    $discipline = hrWith(['employees', 'employees.discipline']);

    $this->actingAs($discipline, 'admin')->get('/admin/employees/discipline')->assertOk();
    $this->actingAs($discipline, 'admin')->get("/admin/employees/{$this->employee->id}/offboarding")->assertOk();
    $this->actingAs($discipline, 'admin')->get('/admin/employees/create')->assertForbidden();
    $this->actingAs($discipline, 'admin')->post('/admin/employees/suspend', ['ids' => [$this->employee->id], 'reason' => 'x'])->assertForbidden();
});

it('needs the Employees permission as well: the new ones alone open nothing', function () {
    $only = hrWith(['employees.accounts', 'employees.discipline']);

    $this->actingAs($only, 'admin')->get('/admin/employees/discipline')->assertForbidden();
    $this->actingAs($only, 'admin')->get('/admin/employees/create')->assertForbidden();
});

it('always lets a Super Admin and the mother admin do everything', function () {
    $super = Admin::factory()->create(['full_access' => true, 'is_super_admin' => false]);

    $this->actingAs($super, 'admin')->get('/admin/employees/create')->assertOk();
    $this->actingAs($super, 'admin')->get('/admin/employees/discipline')->assertOk();
});

it('tells the screen what the person may do, so the buttons can be hidden', function () {
    $records = hrWith(['employees']);

    $page = $this->actingAs($records, 'admin')->get('/admin/employees')->viewData('page')['props'];

    expect($page['can'])->toBe(['accounts' => false, 'discipline' => false]);
});

it('gives everyone who already held Employees the two new permissions, directly or through a role', function () {
    PermissionCatalogue::ensure();
    $role = Role::findOrCreate('HR officer test', 'admin');
    $role->givePermissionTo('employees');
    $direct = hrWith(['employees']);
    $other = hrWith(['blogs']);
    DB::connection('admin')->table('model_has_permissions')->whereIn('permission_id', DB::connection('admin')->table('permissions')->whereIn('name', ['employees.accounts', 'employees.discipline'])->pluck('id'))->delete();
    DB::connection('admin')->table('role_has_permissions')->where('role_id', $role->id)->whereIn('permission_id', DB::connection('admin')->table('permissions')->whereIn('name', ['employees.accounts', 'employees.discipline'])->pluck('id'))->delete();

    (require base_path('database/migrations/2026_12_27_240000_split_employees_permission.php'))->up();

    expect($role->fresh()->hasPermissionTo('employees.accounts'))->toBeTrue()->and($role->fresh()->hasPermissionTo('employees.discipline'))->toBeTrue()
        ->and($direct->fresh()->canAccess('employees.accounts'))->toBeTrue()->and($direct->fresh()->canAccess('employees.discipline'))->toBeTrue()
        ->and($other->fresh()->canAccess('employees.accounts'))->toBeFalse();
});
