<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;

/**
 * The fields of the old website that no page reads any more: the category marketing page, the old home page's floating
 * cards and the sub category's price and rating. Their data and pictures are deleted; down() brings back empty columns.
 */
return new class extends Migration
{
    private const CATEGORY_COLUMNS = [
        'long_description', 'headings', 'sub_services', 'reasons', 'color',
        'floating_card_enabled', 'floating_card_title', 'floating_card_description',
        'floating_card_image', 'floating_card_thumb', 'floating_card_sort_order',
    ];

    public function up(): void
    {
        $files = DB::table('categories')->pluck('floating_card_image')
            ->merge(DB::table('categories')->pluck('floating_card_thumb'))
            ->merge(DB::table('category_portfolio_items')->pluck('image'))
            // only uploaded files: a path or address was never ours to delete
            ->filter(fn (?string $path): bool => $path !== null && $path !== ''
                && ! str_starts_with($path, '/') && ! str_starts_with($path, 'http'))
            ->unique()
            ->values()
            ->all();

        Schema::dropIfExists('category_portfolio_items');
        Schema::table('categories', fn (Blueprint $table) => $table->dropColumn(self::CATEGORY_COLUMNS));
        Schema::table('portfolio_sub_categories', fn (Blueprint $table) => $table->dropColumn(['price', 'rating', 'reviews_count']));

        Storage::disk('public')->delete($files);
    }

    public function down(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            $table->text('long_description')->nullable();
            $table->json('headings')->nullable();
            $table->json('sub_services')->nullable();
            $table->json('reasons')->nullable();
            $table->string('color')->nullable();
            $table->boolean('floating_card_enabled')->default(false);
            $table->string('floating_card_title')->nullable();
            $table->text('floating_card_description')->nullable();
            $table->string('floating_card_image')->nullable();
            $table->string('floating_card_thumb')->nullable();
            $table->unsignedInteger('floating_card_sort_order')->default(0);
        });

        Schema::table('portfolio_sub_categories', function (Blueprint $table) {
            $table->string('price')->nullable();
            $table->decimal('rating', 3, 1)->default(5.0);
            $table->unsignedInteger('reviews_count')->default(0);
        });

        Schema::create('category_portfolio_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->string('category');
            $table->text('description')->nullable();
            $table->string('image');
            $table->string('alt');
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }
};
