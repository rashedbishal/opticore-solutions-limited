<?php

use App\Models\Admin;
use App\Support\Permissions\PermissionCatalogue;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    private const NEW = ['employees.accounts', 'employees.discipline'];

    /**
     * The Employees permission used to cover accounts, warnings and leaving as well. Everyone (and every role) that
     * holds it now also gets the two new permissions, so nobody loses anything on the day it is split.
     */
    public function up(): void
    {
        PermissionCatalogue::forget();
        PermissionCatalogue::ensure();
        $db = DB::connection('admin');
        $employees = $db->table('permissions')->where('name', 'employees')->where('guard_name', 'admin')->value('id');
        $new = $db->table('permissions')->whereIn('name', self::NEW)->where('guard_name', 'admin')->pluck('id');

        if ($employees !== null) {
            foreach ($db->table('role_has_permissions')->where('permission_id', $employees)->whereIn('role_id', $db->table('roles')->select('id'))->pluck('role_id') as $roleId) {
                foreach ($new as $permissionId) {
                    $db->table('role_has_permissions')->insertOrIgnore(['permission_id' => $permissionId, 'role_id' => $roleId]);
                }
            }

            foreach ($db->table('model_has_permissions')->where('permission_id', $employees)->where('model_type', (new Admin)->getMorphClass())->whereIn('model_id', $db->table('admins')->select('id'))->pluck('model_id') as $adminId) {
                foreach ($new as $permissionId) {
                    $db->table('model_has_permissions')->insertOrIgnore(['permission_id' => $permissionId, 'model_id' => $adminId, 'model_type' => (new Admin)->getMorphClass()]);
                }
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        $db = DB::connection('admin');
        $ids = $db->table('permissions')->whereIn('name', self::NEW)->pluck('id');
        $db->table('role_has_permissions')->whereIn('permission_id', $ids)->delete();
        $db->table('model_has_permissions')->whereIn('permission_id', $ids)->delete();
        $db->table('permissions')->whereIn('id', $ids)->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
