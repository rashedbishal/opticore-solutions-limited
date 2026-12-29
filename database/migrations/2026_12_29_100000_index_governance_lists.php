<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Indexes for the Governance lists: the recycle bin (deleted records, newest first), signed-in devices (open
 * sign-ins, newest first) and changes waiting for approval. Each holds only the rows its list asks for, so it stays
 * small however much history there is.
 */
return new class extends Migration
{
    /** @var array<string, array<int, string>> connection => tables whose deleted rows the recycle bin lists */
    private const BINNED = [
        'pgsql' => ['companies', 'services', 'order_requests', 'quotations', 'service_orders', 'invoices', 'users'],
        'admin' => ['departments', 'designations', 'employment_types', 'employees'],
    ];

    public function up(): void
    {
        // (`if not exists`: the admin test database keeps its tables between runs)
        foreach (self::BINNED as $connection => $tables) {
            foreach ($tables as $table) {
                DB::connection($this->name($connection))->statement("create index if not exists {$table}_binned_idx on {$table} (deleted_at desc, id desc) where deleted_at is not null");
            }
        }

        $admin = DB::connection('admin');
        $admin->statement('create index if not exists admin_sessions_open_idx on admin_sessions (last_seen_at desc, id desc) where ended_at is null');
        $admin->statement("create index if not exists edit_permissions_open_idx on edit_permissions (status, created_at, id) where status in ('pending', 'approved')");
    }

    public function down(): void
    {
        foreach (self::BINNED as $connection => $tables) {
            foreach ($tables as $table) {
                DB::connection($this->name($connection))->statement("drop index if exists {$table}_binned_idx");
            }
        }

        DB::connection('admin')->statement('drop index if exists admin_sessions_open_idx');
        DB::connection('admin')->statement('drop index if exists edit_permissions_open_idx');
    }

    /** `pgsql` here means the main database, whatever the default connection is called. */
    private function name(string $connection): ?string
    {
        return $connection === 'pgsql' ? null : $connection;
    }
};
