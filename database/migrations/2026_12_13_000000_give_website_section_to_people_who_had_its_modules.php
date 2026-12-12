<?php

use App\Models\Admin;
use App\Models\Permission;
use App\Models\Role;
use App\Support\Permissions\PermissionCatalogue;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\PermissionRegistrar;

/**
 * The website content modules moved out of Communication and Production into the new Website section, and the
 * website's contact details moved from Configuration to a new "Website settings" screen. People keep what they
 * could do before: whoever held the Communication or Production section gets Website, and whoever could open
 * Configuration gets the Website settings permission. (Runs after the move into the roles package.)
 */
return new class extends Migration
{
    protected $connection = 'admin';

    public function up(): void
    {
        $db = DB::connection('admin');
        $type = (new Admin)->getMorphClass();
        PermissionCatalogue::ensure();

        $website = Role::findOrCreate(PermissionCatalogue::sectionRoleName('website'), PermissionCatalogue::GUARD);
        $settings = Permission::findOrCreate('website-settings', PermissionCatalogue::GUARD);
        $configuration = Permission::query()->where(['name' => 'configuration', 'guard_name' => PermissionCatalogue::GUARD])->first();

        $heldSection = Role::query()
            ->whereIn('name', [PermissionCatalogue::sectionRoleName('communication'), PermissionCatalogue::sectionRoleName('production')])
            ->pluck('id');

        $db->table('model_has_roles')->where('model_type', $type)->whereIn('role_id', $heldSection)->pluck('model_id')->unique()
            ->each(function ($id) use ($db, $website, $type): void {
                $db->table('model_has_roles')->insertOrIgnore(['role_id' => $website->id, 'model_id' => $id, 'model_type' => $type]);
            });

        if ($configuration !== null) {
            $db->table('model_has_permissions')->where('model_type', $type)->where('permission_id', $configuration->id)->pluck('model_id')
                ->each(function ($id) use ($db, $settings, $type): void {
                    $db->table('model_has_permissions')->insertOrIgnore(['permission_id' => $settings->id, 'model_id' => $id, 'model_type' => $type]);
                });
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        // Nothing to undo: the extra access is harmless if the section is removed.
    }
};
