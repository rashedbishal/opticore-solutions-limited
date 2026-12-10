<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Who may move a project's due date (PRJ-14), chosen per project.
     */
    public function up(): void
    {
        if (Schema::hasColumn('projects', 'deadline_rule')) {
            return;
        }

        Schema::table('projects', function (Blueprint $table) {
            $table->string('deadline_rule', 12)->default('anyone'); // anyone | pm | super_admin
        });
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn('deadline_rule');
        });
    }
};
