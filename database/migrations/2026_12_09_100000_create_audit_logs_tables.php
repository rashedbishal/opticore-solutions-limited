<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One audit table per database (decision AUD-01 A): changes to a record are
     * logged in the same database as the record, so staff data such as salaries
     * never leaves the isolated `admin` database. The migration itself runs on
     * the default connection (see scripts/deploy/deploy.sh: no second
     * `--database=` pass) and creates the table on each connection explicitly.
     *
     * @var array<int, string>
     */
    private const CONNECTIONS = ['pgsql', 'admin'];

    public function up(): void
    {
        foreach (self::CONNECTIONS as $connection) {
            if (Schema::connection($connection)->hasTable('audit_logs')) {
                continue;
            }

            Schema::connection($connection)->create('audit_logs', function (Blueprint $table) {
                $table->ulid('id')->primary();
                $table->timestampTz('occurred_at')->index();
                $table->string('actor_type', 16)->nullable();
                $table->unsignedBigInteger('actor_id')->nullable();
                $table->string('actor_name')->nullable();
                $table->string('action', 32);
                $table->string('auditable_type');
                $table->string('auditable_id');
                $table->jsonb('old_values')->nullable();
                $table->jsonb('new_values')->nullable();
                $table->text('reason')->nullable();
                $table->string('ip_address', 45)->nullable();
                $table->string('user_agent', 255)->nullable();

                $table->index(['auditable_type', 'auditable_id']);
                $table->index(['actor_type', 'actor_id']);
            });
        }
    }

    public function down(): void
    {
        foreach (self::CONNECTIONS as $connection) {
            Schema::connection($connection)->dropIfExists('audit_logs');
        }
    }
};
