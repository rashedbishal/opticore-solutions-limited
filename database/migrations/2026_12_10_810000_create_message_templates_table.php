<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The agency's own wording for client emails (NOT-03). No row means the
     * built-in wording is used.
     */
    public function up(): void
    {
        if (Schema::hasTable('message_templates')) {
            return;
        }

        Schema::create('message_templates', function (Blueprint $table) {
            $table->string('key', 40)->primary();
            $table->string('subject', 200);
            $table->string('headline', 150);
            $table->text('body');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('message_templates');
    }
};
