<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Projects and tasks (M6). They live beside the client's order, so on the
     * default database. Staff are in the admin database: employee ids are kept
     * as plain numbers with no foreign key (the same way leads do it).
     */
    public function up(): void
    {
        if (Schema::hasTable('projects')) {
            return;
        }

        Schema::create('project_statuses', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->boolean('is_finished')->default(false); // ticked by an admin: counts as done
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('projects', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('reference', 24)->unique(); // PRJ-2026-00001
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignUlid('service_order_id')->unique()->constrained('service_orders')->cascadeOnDelete();
            $table->string('name');
            $table->foreignId('status_id')->constrained('project_statuses');
            $table->unsignedBigInteger('pm_employee_id')->nullable();
            $table->date('due_on')->nullable();
            $table->timestamps();
        });

        Schema::create('sub_projects', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
            $table->string('name');
            $table->unsignedBigInteger('department_id');
            $table->string('approval', 12)->default('pending'); // pending | approved | rejected
            $table->unsignedBigInteger('decided_by_employee_id')->nullable();
            $table->string('decided_by_name')->nullable();
            $table->timestamp('decided_at')->nullable();
            $table->string('decision_note')->nullable();
            $table->timestamps();

            $table->index(['department_id', 'approval']);
        });

        Schema::create('project_tasks', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('sub_project_id')->constrained('sub_projects')->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->foreignId('status_id')->constrained('project_statuses');
            $table->decimal('estimated_hours', 8, 2)->default(1);
            $table->date('due_on')->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('project_task_assignees', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('project_task_id')->constrained('project_tasks')->cascadeOnDelete();
            $table->unsignedBigInteger('employee_id');
            $table->timestamps();

            $table->unique(['project_task_id', 'employee_id']);
            $table->index('employee_id');
        });

        $now = now();
        foreach ([['Not started', false], ['In progress', false], ['Waiting for client', false], ['On hold', false], ['Done', true]] as $i => [$name, $finished]) {
            DB::table('project_statuses')->insert(['name' => $name, 'is_finished' => $finished, 'sort_order' => $i + 1, 'created_at' => $now, 'updated_at' => $now]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('project_task_assignees');
        Schema::dropIfExists('project_tasks');
        Schema::dropIfExists('sub_projects');
        Schema::dropIfExists('projects');
        Schema::dropIfExists('project_statuses');
    }
};
