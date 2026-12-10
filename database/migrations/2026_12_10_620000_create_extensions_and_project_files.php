<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Asking for more time on a task (PRJ-20, decided case by case) and the
     * fixed project file folders (PRJ-24).
     */
    public function up(): void
    {
        if (Schema::hasTable('task_extension_requests')) {
            return;
        }

        Schema::create('task_extension_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('project_task_id')->constrained('project_tasks')->cascadeOnDelete();
            $table->unsignedBigInteger('employee_id');
            $table->string('employee_name');
            $table->date('requested_due_on');
            $table->string('reason', 500);
            $table->string('status', 10)->default('pending'); // pending | approved | rejected
            $table->string('answer', 500)->nullable();
            $table->string('decided_by_name')->nullable();
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();
        });

        Schema::create('project_files', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
            $table->string('folder', 12);
            $table->string('file_path');
            $table->string('original_name');
            $table->unsignedBigInteger('size');
            $table->string('uploaded_by_name')->nullable();
            $table->timestamps();

            $table->index(['project_id', 'folder']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_files');
        Schema::dropIfExists('task_extension_requests');
    }
};
