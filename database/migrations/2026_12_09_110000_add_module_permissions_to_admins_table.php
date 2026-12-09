<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The connection name for the migration.
     *
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * Step 1 of 2 (expand): the per-admin module keys move from `permissions`
     * to `module_permissions`, so the name `permissions` is free for the roles
     * package (spatie/laravel-permission) that owns it. The old column stays
     * and is kept in sync by the Admin model, so the previous release keeps
     * working during a deploy swap or rollback. Step 2 (a later migration, one
     * deploy after this one) drops it.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('admins', 'module_permissions')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->json('module_permissions')->nullable()->after('permissions');
        });

        DB::connection('admin')->statement('UPDATE admins SET module_permissions = permissions');
    }

    public function down(): void
    {
        if (! Schema::connection('admin')->hasColumn('admins', 'module_permissions')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn('module_permissions');
        });
    }
};
