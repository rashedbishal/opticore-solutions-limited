<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A sub category's thumbnail and its gallery files are converted in the background (ConvertPortfolioMedia), as the
 * home videos are. `image` / `media_path` stay the finished file (what the public site reads); these columns say whether
 * a new upload is still being converted, or failed and why, and where the upload waits meanwhile.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('portfolio_sub_categories', function (Blueprint $table) {
            $table->string('image_status', 20)->nullable()->after('image');
            $table->string('image_error', 500)->nullable()->after('image_status');
            $table->string('image_source')->nullable()->after('image_error');
        });

        Schema::table('portfolios', function (Blueprint $table) {
            // (what is there already is finished)
            $table->string('status', 20)->default('ready')->after('media_type');
            $table->string('error', 500)->nullable()->after('status');
            $table->string('source_path')->nullable()->after('error');
        });
    }

    public function down(): void
    {
        Schema::table('portfolios', fn (Blueprint $table) => $table->dropColumn(['status', 'error', 'source_path']));
        Schema::table('portfolio_sub_categories', fn (Blueprint $table) => $table->dropColumn(['image_status', 'image_error', 'image_source']));
    }
};
