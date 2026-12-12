<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The meal database keeps its own change history too (AUD-01, AUD-03), like
     * the other two. The runner uses the default connection, so the table is
     * created on `meal` explicitly (see the note in the first audit migration).
     */
    public function up(): void
    {
        if (Schema::connection('meal')->hasTable('audit_logs')) {
            return;
        }

        Schema::connection('meal')->create('audit_logs', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->timestamp('occurred_at')->index();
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

    public function down(): void
    {
        Schema::connection('meal')->dropIfExists('audit_logs');
    }
};
