<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * An assignee saying a task has a problem (TPL-09). The task stays active
     * until the Team Leader decides.
     */
    public function up(): void
    {
        if (Schema::hasTable('project_task_flags')) {
            return;
        }

        Schema::create('project_task_flags', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('project_task_id')->constrained('project_tasks')->cascadeOnDelete();
            $table->unsignedBigInteger('employee_id');
            $table->string('employee_name');
            $table->string('reason', 500);
            $table->string('resolution', 500)->nullable();
            $table->string('resolved_by_name')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['project_task_id', 'resolved_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_task_flags');
    }
};
