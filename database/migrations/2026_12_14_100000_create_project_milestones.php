<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Milestones: checkpoints on a whole project or on one sub-project, and the
     * milestones a template hands to every sub-project made from it.
     */
    public function up(): void
    {
        if (! Schema::hasTable('project_milestones')) {
            Schema::create('project_milestones', function (Blueprint $table) {
                $table->ulid('id')->primary();
                $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
                $table->foreignUlid('sub_project_id')->nullable()->constrained('sub_projects')->cascadeOnDelete();
                $table->string('name');
                $table->date('due_on')->nullable();
                $table->date('original_due_on')->nullable();
                $table->unsignedBigInteger('owner_employee_id')->nullable();
                $table->boolean('client_facing')->default(false);
                $table->string('status', 8)->default('open'); // open | done
                $table->unsignedSmallInteger('sort_order')->default(0);
                $table->timestamp('completed_at')->nullable();
                $table->string('completed_by_name')->nullable();
                $table->timestamps();

                $table->index(['project_id', 'sort_order']);
            });
        }

        if (! Schema::hasTable('project_milestone_changes')) {
            Schema::create('project_milestone_changes', function (Blueprint $table) {
                $table->id();
                $table->foreignUlid('project_milestone_id')->constrained('project_milestones')->cascadeOnDelete();
                $table->date('from_due_on')->nullable();
                $table->date('to_due_on')->nullable();
                $table->string('reason', 500);
                $table->string('changed_by_name');
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('project_template_milestones')) {
            Schema::create('project_template_milestones', function (Blueprint $table) {
                $table->id();
                $table->foreignId('project_template_id')->constrained('project_templates')->cascadeOnDelete();
                $table->unsignedInteger('position');
                $table->string('name');
                $table->unsignedSmallInteger('due_offset_days')->nullable();
                $table->boolean('client_facing')->default(false);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('project_template_milestones');
        Schema::dropIfExists('project_milestone_changes');
        Schema::dropIfExists('project_milestones');
    }
};
