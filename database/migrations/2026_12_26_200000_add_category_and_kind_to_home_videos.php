<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A swarm item (a video or an image) belongs to a category: the home page plays the selected category's items.
     * `kind` tells a video from an image (an image is converted to WebP; its file path is kept in `video_path`).
     * The category is restricted: a category that still has swarm items cannot be deleted.
     */
    public function up(): void
    {
        Schema::table('home_videos', function (Blueprint $table) {
            $table->string('kind', 10)->default('video')->after('list');
            $table->foreignId('category_id')->nullable()->after('kind')->constrained('categories')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('home_videos', function (Blueprint $table) {
            $table->dropConstrainedForeignId('category_id');
            $table->dropColumn('kind');
        });
    }
};
