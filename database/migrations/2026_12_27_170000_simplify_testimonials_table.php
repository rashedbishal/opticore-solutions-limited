<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Testimonials now feed the "Clients Success" cards of the new home: the comment is called the description, and the star
// rating and photo are gone. The uploaded photo files are left in storage (the storage clean-up tool can remove them).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('testimonials', function (Blueprint $table) {
            $table->renameColumn('comment', 'description');
            $table->dropColumn(['rating', 'image_path']);
        });
    }

    public function down(): void
    {
        Schema::table('testimonials', function (Blueprint $table) {
            $table->renameColumn('description', 'comment');
            $table->string('image_path')->nullable();
            $table->unsignedTinyInteger('rating')->default(5);
        });
    }
};
