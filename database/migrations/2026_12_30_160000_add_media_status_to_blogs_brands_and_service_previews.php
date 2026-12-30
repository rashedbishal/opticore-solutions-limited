<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Content optimization for the blog cover, the brand logo and the previews of a service's order form: the upload is
 * converted in the background (ConvertPortfolioMedia). The existing `image` / `logo_path` stay the finished file; these
 * columns say whether a new upload is still being converted, or failed and why, and where it waits meanwhile.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('blogs', function (Blueprint $table) {
            $table->string('image_status', 20)->nullable();
            $table->string('image_error', 500)->nullable();
            $table->string('image_source')->nullable();
        });

        Schema::table('brands', function (Blueprint $table) {
            $table->string('logo_status', 20)->nullable();
            $table->string('logo_error', 500)->nullable();
            $table->string('logo_source')->nullable();
        });

        Schema::create('service_previews', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 10);                  // image | video
            $table->string('status', 20)->default('processing');
            $table->string('error', 500)->nullable();
            $table->string('source_path')->nullable();   // the upload, until converted (private disk)
            $table->string('path')->nullable();          // the finished file (public disk)
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_previews');
        Schema::table('brands', fn (Blueprint $table) => $table->dropColumn(['logo_status', 'logo_error', 'logo_source']));
        Schema::table('blogs', fn (Blueprint $table) => $table->dropColumn(['image_status', 'image_error', 'image_source']));
    }
};
