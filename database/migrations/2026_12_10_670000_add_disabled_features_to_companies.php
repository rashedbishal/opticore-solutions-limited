<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Portal features agency staff have switched off for a company (CLI-18,
     * CLI-19). Reviews and approvals can never be switched off (CLI-27).
     */
    public function up(): void
    {
        if (Schema::hasColumn('companies', 'disabled_features')) {
            return;
        }

        Schema::table('companies', function (Blueprint $table) {
            $table->json('disabled_features')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn('disabled_features');
        });
    }
};
