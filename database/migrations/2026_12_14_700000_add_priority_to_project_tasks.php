<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Task priority: critical, high, medium (the usual) or low.
     */
    public function up(): void
    {
        if (! Schema::hasColumn('project_tasks', 'priority')) {
            Schema::table('project_tasks', function (Blueprint $table) {
                $table->string('priority', 8)->default('medium');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('project_tasks', 'priority')) {
            Schema::table('project_tasks', fn (Blueprint $table) => $table->dropColumn('priority'));
        }
    }
};
