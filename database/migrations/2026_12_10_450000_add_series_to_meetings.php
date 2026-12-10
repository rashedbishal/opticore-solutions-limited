<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('meetings', 'series_id')) {
            return;
        }

        Schema::table('meetings', function (Blueprint $table) {
            $table->string('series_id', 26)->nullable()->index(); // meetings that repeat share one
        });
    }

    public function down(): void
    {
        Schema::table('meetings', function (Blueprint $table) {
            $table->dropColumn('series_id');
        });
    }
};
