<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Which announcement notices a client has closed on their dashboard.
     * (The announcements themselves live in the admin database.)
     */
    public function up(): void
    {
        if (! Schema::hasTable('client_announcement_dismissals')) {
            Schema::create('client_announcement_dismissals', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->unsignedBigInteger('announcement_id');
                $table->timestamps();

                $table->unique(['user_id', 'announcement_id']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('client_announcement_dismissals');
    }
};
