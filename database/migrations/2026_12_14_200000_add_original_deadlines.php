<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The first due date of a project or task is kept for good, and every
     * move of it is logged with who, why and where it came from.
     */
    public function up(): void
    {
        foreach (['projects', 'project_tasks'] as $name) {
            if (! Schema::hasColumn($name, 'original_due_on')) {
                Schema::table($name, function (Blueprint $table) {
                    $table->date('original_due_on')->nullable();
                });

                DB::table($name)->whereNotNull('due_on')->update(['original_due_on' => DB::raw('due_on')]);
            }
        }

        if (! Schema::hasTable('deadline_changes')) {
            Schema::create('deadline_changes', function (Blueprint $table) {
                $table->id();
                $table->string('subject_type', 12); // project | task
                $table->string('subject_id', 26);
                $table->date('from_due_on')->nullable();
                $table->date('to_due_on')->nullable();
                $table->string('reason', 500);
                $table->string('source', 12); // manual | extension | hold | client_wait
                $table->string('changed_by_name');
                $table->timestamps();

                $table->index(['subject_type', 'subject_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('deadline_changes');

        foreach (['projects', 'project_tasks'] as $name) {
            if (Schema::hasColumn($name, 'original_due_on')) {
                Schema::table($name, fn (Blueprint $table) => $table->dropColumn('original_due_on'));
            }
        }
    }
};
