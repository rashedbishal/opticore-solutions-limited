<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A client's rating of a finished project, asked once after final delivery
     * (EXI-07). Kept apart from the older shop-order reviews.
     */
    public function up(): void
    {
        if (Schema::hasTable('project_reviews')) {
            return;
        }

        Schema::create('project_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('project_id')->unique()->constrained('projects')->cascadeOnDelete();
            $table->unsignedBigInteger('user_id');
            $table->unsignedTinyInteger('rating');
            $table->string('comment', 2000)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_reviews');
    }
};
