<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Why a setting was changed (the emergency switches ask for it).
     */
    public function up(): void
    {
        if (Schema::hasColumn('setting_changes', 'reason')) {
            return;
        }

        Schema::table('setting_changes', function (Blueprint $table) {
            $table->string('reason', 255)->nullable()->after('changed_by_name');
        });
    }

    public function down(): void
    {
        Schema::table('setting_changes', function (Blueprint $table) {
            $table->dropColumn('reason');
        });
    }
};
