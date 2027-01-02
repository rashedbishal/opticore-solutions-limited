<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A picture picked in a CMS form (a sub category's thumbnail, a blog cover, a brand logo): converted at once, attached when the form is saved.
        Schema::create('staged_thumbnails', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 20)->default('thumbnail'); // thumbnail|blog|brand|about_md|about_team
            $table->string('status', 20)->default('processing');
            $table->text('error')->nullable();
            $table->string('source_path')->nullable();
            $table->string('path')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('staged_thumbnails');
    }
};
