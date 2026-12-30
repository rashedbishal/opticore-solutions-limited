<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One switch for the "What clients say" section on every sub category page (CMS: Website > Website settings,
     * mother admin only). Off until it is turned on.
     */
    public function up(): void
    {
        if (Schema::hasColumn('site_settings', 'show_reviews')) {
            return;
        }

        Schema::table('site_settings', function (Blueprint $table) {
            $table->boolean('show_reviews')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('site_settings', function (Blueprint $table) {
            $table->dropColumn('show_reviews');
        });
    }
};
