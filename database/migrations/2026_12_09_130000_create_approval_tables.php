<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Approval requests live in the same database as the record they are about
     * (decision AUD-02 A: one shared engine, data beside the record), so the
     * tables exist on both the main and the admin connection. Like the audit
     * tables, this runs on the default connection and creates both explicitly.
     *
     * @var array<int, string>
     */
    private const CONNECTIONS = ['pgsql', 'admin'];

    public function up(): void
    {
        foreach (self::CONNECTIONS as $connection) {
            if (Schema::connection($connection)->hasTable('approval_requests')) {
                continue;
            }

            Schema::connection($connection)->create('approval_requests', function (Blueprint $table) {
                $table->ulid('id')->primary();
                $table->string('subject_type');
                $table->string('subject_id');
                $table->string('type', 64);
                $table->string('status', 16)->default('pending'); // pending|approved|rejected|cancelled
                $table->string('requester_type', 16)->nullable(); // admin|user
                $table->unsignedBigInteger('requester_id')->nullable();
                $table->string('requester_name')->nullable();
                $table->text('reason')->nullable();
                $table->jsonb('payload')->nullable();
                $table->timestampTz('decided_at')->nullable();
                $table->timestamps();

                $table->index(['subject_type', 'subject_id']);
                $table->index(['status', 'type']);
            });

            Schema::connection($connection)->create('approval_steps', function (Blueprint $table) {
                $table->ulid('id')->primary();
                $table->foreignUlid('approval_request_id')->constrained('approval_requests')->cascadeOnDelete();
                $table->unsignedSmallInteger('position');
                $table->string('rule', 80);
                $table->string('status', 16)->default('waiting'); // waiting|pending|approved|rejected
                $table->unsignedBigInteger('decided_by_id')->nullable(); // Admin id, no FK (admin DB)
                $table->string('decided_by_name')->nullable();
                $table->boolean('is_override')->default(false);
                $table->text('comment')->nullable();
                $table->timestampTz('decided_at')->nullable();
                $table->timestamps();

                $table->unique(['approval_request_id', 'position']);
                $table->index(['status', 'rule']);
            });
        }
    }

    public function down(): void
    {
        foreach (self::CONNECTIONS as $connection) {
            Schema::connection($connection)->dropIfExists('approval_steps');
            Schema::connection($connection)->dropIfExists('approval_requests');
        }
    }
};
