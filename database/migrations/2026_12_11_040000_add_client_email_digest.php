<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Clients may choose one daily summary instead of an email for each update
     * (NOT-05).
     */
    public function up(): void
    {
        if (Schema::hasTable('client_notices')) {
            return;
        }

        Schema::table('users', function (Blueprint $table) {
            $table->boolean('email_digest')->default(false);
        });

        Schema::create('client_notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('title');
            $table->string('url', 500)->nullable();
            $table->timestamps();

            $table->index('user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_notices');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('email_digest');
        });
    }
};
