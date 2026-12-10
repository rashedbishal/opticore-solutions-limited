<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A starting budget a template gives a project (TPL-02).
     */
    public function up(): void
    {
        if (Schema::hasColumn('project_templates', 'default_budget')) {
            return;
        }

        Schema::table('project_templates', function (Blueprint $table) {
            $table->decimal('default_budget', 14, 2)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('project_templates', function (Blueprint $table) {
            $table->dropColumn('default_budget');
        });
    }
};
