<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Who did a task, or managed a project, before and after each change, with
     * who changed it, when and why.
     */
    public function up(): void
    {
        if (! Schema::hasTable('assignment_changes')) {
            Schema::create('assignment_changes', function (Blueprint $table) {
                $table->id();
                $table->string('subject_type', 12); // task | project_pm
                $table->string('subject_id', 26);
                $table->json('from_employee_ids');
                $table->json('to_employee_ids');
                $table->string('from_names', 500)->nullable();
                $table->string('to_names', 500)->nullable();
                $table->string('reason', 500)->nullable();
                $table->string('changed_by_name');
                $table->timestamps();

                $table->index(['subject_type', 'subject_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('assignment_changes');
    }
};
