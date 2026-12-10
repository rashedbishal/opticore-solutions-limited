<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Experience is a level the Team Leader sets (TPL-08), skills are free text
     * (TPL-07), and a template step may pick a qualified person (TPL-06).
     */
    public function up(): void
    {
        if (! Schema::connection('admin')->hasColumn('employees', 'skill_level')) {
            Schema::connection('admin')->table('employees', function (Blueprint $table) {
                $table->unsignedSmallInteger('skill_level')->nullable(); // 1 (new) to 5 (expert)
                $table->string('skills', 500)->nullable();
            });
        }

        if (! Schema::hasColumn('project_template_tasks', 'auto_assign')) {
            Schema::table('project_template_tasks', function (Blueprint $table) {
                $table->boolean('auto_assign')->default(false);
                $table->unsignedSmallInteger('min_level')->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::table('project_template_tasks', function (Blueprint $table) {
            $table->dropColumn(['auto_assign', 'min_level']);
        });

        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->dropColumn(['skill_level', 'skills']);
        });
    }
};
