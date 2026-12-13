<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A recovery plan for a project that is slipping: why, what will be done
     * (with owners and dates), the new target date and what it costs.
     */
    public function up(): void
    {
        if (! Schema::hasTable('project_recovery_plans')) {
            Schema::create('project_recovery_plans', function (Blueprint $table) {
                $table->ulid('id')->primary();
                $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
                $table->text('cause');
                $table->date('new_target_on')->nullable();
                $table->decimal('extra_cost', 12, 2)->nullable();
                $table->decimal('extra_hours', 8, 2)->nullable();
                $table->string('status', 10)->default('pending'); // pending | approved | rejected | applied
                $table->unsignedBigInteger('written_by_admin_id')->nullable();
                $table->string('written_by_name');
                $table->timestamp('applied_at')->nullable();
                $table->timestamps();

                $table->index(['project_id', 'status']);
            });
        }

        if (! Schema::hasTable('project_recovery_actions')) {
            Schema::create('project_recovery_actions', function (Blueprint $table) {
                $table->id();
                $table->foreignUlid('project_recovery_plan_id')->constrained('project_recovery_plans')->cascadeOnDelete();
                $table->string('title');
                $table->unsignedBigInteger('owner_employee_id')->nullable();
                $table->date('due_on')->nullable();
                $table->timestamp('done_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('project_recovery_actions');
        Schema::dropIfExists('project_recovery_plans');
    }
};
