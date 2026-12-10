<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Work templates (M7). A template is one department's recipe for a
     * sub-project: its tasks, hours, due-date offsets, dependencies and a
     * default assignee. Linking templates to a service fills a new project in
     * automatically; several templates on one service combine into the project.
     */
    public function up(): void
    {
        if (Schema::hasTable('project_templates')) {
            return;
        }

        Schema::create('project_templates', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->unsignedBigInteger('department_id'); // admin database: no foreign key
            $table->foreignUlid('service_id')->nullable()->constrained('services')->nullOnDelete();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('project_template_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_template_id')->constrained('project_templates')->cascadeOnDelete();
            $table->unsignedSmallInteger('position');
            $table->string('title');
            $table->decimal('estimated_hours', 8, 2)->default(1);
            $table->unsignedSmallInteger('due_offset_days')->nullable(); // days after the template is applied
            $table->unsignedBigInteger('default_assignee_employee_id')->nullable();
            $table->unsignedSmallInteger('depends_on_position')->nullable(); // finish-to-start
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_template_tasks');
        Schema::dropIfExists('project_templates');
    }
};
