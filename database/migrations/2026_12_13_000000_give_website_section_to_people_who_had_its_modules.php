<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The website content modules moved out of Communication and Production into the new Website section, and the
 * website's contact details moved from Configuration to a new "Website settings" screen. People keep what they
 * could do before: whoever held Communication or Production gets Website, and whoever could open Configuration
 * gets the Website settings permission.
 */
return new class extends Migration
{
    protected $connection = 'admin';

    public function up(): void
    {
        DB::connection('admin')->table('admins')->orderBy('id')->each(function ($admin): void {
            $roles = json_decode($admin->section_roles ?? '[]', true) ?: [];
            $permissions = json_decode($admin->module_permissions ?? '[]', true) ?: [];
            $changed = false;

            if ((in_array('communication', $roles, true) || in_array('production', $roles, true)) && ! in_array('website', $roles, true)) {
                $roles[] = 'website';
                $changed = true;
            }

            if (in_array('configuration', $permissions, true) && ! in_array('website-settings', $permissions, true)) {
                $permissions[] = 'website-settings';
                $changed = true;
            }

            if ($changed) {
                DB::connection('admin')->table('admins')->where('id', $admin->id)->update([
                    'section_roles' => json_encode(array_values($roles)),
                    'module_permissions' => json_encode(array_values($permissions)),
                    // the legacy column stays in step until it is dropped (see the Admin model)
                    'permissions' => json_encode(array_values($permissions)),
                ]);
            }
        });
    }

    public function down(): void
    {
        // Nothing to undo: the extra access is harmless if the section is removed.
    }
};
