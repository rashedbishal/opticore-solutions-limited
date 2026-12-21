<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Departments, job titles, employment types and services are soft-deleted, and the forms already allow a name
     * that only a deleted row holds. The database still counted deleted rows, so reusing such a name ended in a
     * server error. The uniqueness now applies to live rows only.
     */
    private const INDEXES = [
        ['admin', 'departments', 'departments_name_unique', 'name'],
        ['admin', 'designations', 'designations_name_unique', 'name'],
        ['admin', 'employment_types', 'employment_types_name_unique', 'name'],
        ['pgsql', 'services', 'services_category_id_slug_unique', 'category_id, slug'],
    ];

    public function up(): void
    {
        foreach (self::INDEXES as [$connection, $table, $name, $columns]) {
            $db = DB::connection($connection);
            $db->statement("ALTER TABLE {$table} DROP CONSTRAINT IF EXISTS {$name}");
            $db->statement("DROP INDEX IF EXISTS {$name}");
            $db->statement("CREATE UNIQUE INDEX {$name} ON {$table} ({$columns}) WHERE deleted_at IS NULL");
        }
    }

    public function down(): void
    {
        foreach (self::INDEXES as [$connection, $table, $name, $columns]) {
            $db = DB::connection($connection);
            $db->statement("DROP INDEX IF EXISTS {$name}");
            $db->statement("ALTER TABLE {$table} ADD CONSTRAINT {$name} UNIQUE ({$columns})");
        }
    }
};
