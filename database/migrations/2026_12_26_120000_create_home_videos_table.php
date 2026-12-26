<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The videos of the new home page: one list for the circling reels, one for the video tile swarm. An upload is
     * converted to WebM in the background (status: processing, ready or failed).
     */
    public function up(): void
    {
        Schema::create('home_videos', function (Blueprint $table) {
            $table->id();
            $table->string('list', 20);                       // reels | swarm
            $table->string('title');                          // a name for the CMS only
            $table->string('status', 20)->default('processing');
            $table->string('source_path')->nullable();        // the upload, on the private disk until it is converted
            $table->string('video_path')->nullable();         // the WebM, on the public disk
            $table->string('poster_path')->nullable();        // a still of it, on the public disk (the CMS thumbnail)
            $table->unsignedInteger('width')->nullable();
            $table->unsignedInteger('height')->nullable();
            $table->decimal('duration', 8, 2)->nullable();
            $table->unsignedBigInteger('size_bytes')->nullable();
            $table->text('error')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['list', 'sort_order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('home_videos');
    }
};
