<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Task dependencies (PRJ-18): finish-to-start, start-to-start,
     * finish-to-finish and start-to-finish.
     */
    public function up(): void
    {
        if (Schema::hasTable('project_task_dependencies')) {
            return;
        }

        Schema::create('project_task_dependencies', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('project_task_id')->constrained('project_tasks')->cascadeOnDelete();
            $table->foreignUlid('depends_on_task_id')->constrained('project_tasks')->cascadeOnDelete();
            $table->string('type', 2); // fs | ss | ff | sf
            $table->timestamps();

            $table->unique(['project_task_id', 'depends_on_task_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_task_dependencies');
    }
};
