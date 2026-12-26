<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A short text for a home page video: on the home page, hovering a reel shows its title and this description.
     */
    public function up(): void
    {
        Schema::table('home_videos', function (Blueprint $table) {
            $table->text('description')->nullable()->after('title');
        });
    }

    public function down(): void
    {
        Schema::table('home_videos', function (Blueprint $table) {
            $table->dropColumn('description');
        });
    }
};
