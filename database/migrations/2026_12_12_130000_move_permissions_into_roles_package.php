<?php

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Support\AdminSections;
use App\Support\Permissions\PermissionCatalogue;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\PermissionRegistrar;

/**
 * PRM-01 and PRM-12: what used to sit in two JSON columns on each admin (the module permissions and the section
 * roles) moves into the roles package. Each module key becomes a permission given to the person directly, and
 * each section role becomes the matching empty section role. The old legacy `permissions` column is dropped,
 * because the roles package needs that name for its own relation. `module_permissions` and `section_roles`
 * stay as unused columns for now.
 */
return new class extends Migration
{
    protected $connection = 'admin';

    public function up(): void
    {
        $db = DB::connection('admin');

        PermissionCatalogue::forget();
        PermissionCatalogue::ensure();

        $type = (new Admin)->getMorphClass();

        foreach ($db->table('admins')->get() as $admin) {
            $permissions = $this->list($admin->module_permissions ?? null);
            $sections = $this->list($admin->section_roles ?? null);

            foreach ($permissions as $name) {
                $permission = Permission::findOrCreate($name, PermissionCatalogue::GUARD);
                $exists = $db->table('model_has_permissions')
                    ->where(['permission_id' => $permission->id, 'model_id' => $admin->id, 'model_type' => $type])->exists();

                if (! $exists) {
                    $db->table('model_has_permissions')->insert(['permission_id' => $permission->id, 'model_id' => $admin->id, 'model_type' => $type]);
                }
            }

            foreach ($sections as $key) {
                if (! AdminSections::isValidKey($key)) {
                    continue;
                }

                $role = Role::findOrCreate(PermissionCatalogue::sectionRoleName($key), PermissionCatalogue::GUARD);
                $exists = $db->table('model_has_roles')
                    ->where(['role_id' => $role->id, 'model_id' => $admin->id, 'model_type' => $type])->exists();

                if (! $exists) {
                    $db->table('model_has_roles')->insert(['role_id' => $role->id, 'model_id' => $admin->id, 'model_type' => $type]);
                }
            }
        }

        if (Schema::connection('admin')->hasColumn('admins', 'permissions')) {
            Schema::connection('admin')->table('admins', function ($table): void {
                $table->dropColumn('permissions');
            });
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        if (! Schema::connection('admin')->hasColumn('admins', 'permissions')) {
            Schema::connection('admin')->table('admins', function ($table): void {
                $table->json('permissions')->nullable();
            });
        }
    }

    /** @return array<int, string> */
    private function list(mixed $raw): array
    {
        $decoded = is_string($raw) ? json_decode($raw, true) : $raw;

        return is_array($decoded) ? array_values(array_filter($decoded, 'is_string')) : [];
    }
};
