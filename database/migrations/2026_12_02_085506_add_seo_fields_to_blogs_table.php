<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * SEO fields for blog posts: a meta description used only in the page
 * head (the excerpt stays the visible intro paragraph) and alt text for
 * the cover image. Both are nullable in the database so existing posts
 * keep working; the admin form requires a meta description on save.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('blogs', function (Blueprint $table) {
            $table->string('meta_description')->nullable()->after('excerpt');
            $table->string('image_alt')->nullable()->after('image');
        });
    }

    public function down(): void
    {
        Schema::table('blogs', function (Blueprint $table) {
            $table->dropColumn(['meta_description', 'image_alt']);
        });
    }
};
