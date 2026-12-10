<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Approved knowledge the assistant may answer from (AI-04) and a log of
     * what it said, for review (AI-08) and the monthly cap (AI-03).
     */
    public function up(): void
    {
        if (Schema::hasTable('ai_knowledge')) {
            return;
        }

        Schema::create('ai_knowledge', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('body');
            $table->timestamp('approved_at')->nullable();
            $table->string('approved_by_name')->nullable();
            $table->string('edited_by_name')->nullable();
            $table->timestamps();
        });

        Schema::create('ai_replies', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('conversation_id')->index();
            $table->text('question');
            $table->text('answer')->nullable();
            $table->boolean('failed')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_replies');
        Schema::dropIfExists('ai_knowledge');
    }
};
