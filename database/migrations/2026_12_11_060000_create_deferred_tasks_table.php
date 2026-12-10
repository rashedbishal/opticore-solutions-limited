<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A to-do note for work that has to happen in the other database (ARC-06):
     * the change is saved in one database, and a background job applies the rest,
     * retrying until it works or staff are told.
     */
    public function up(): void
    {
        if (Schema::hasTable('deferred_tasks')) {
            return;
        }

        Schema::create('deferred_tasks', function (Blueprint $table) {
            $table->id();
            $table->string('type', 60);
            $table->jsonb('payload');
            $table->string('status', 8)->default('pending'); // pending | done | failed
            $table->unsignedSmallInteger('attempts')->default(0);
            $table->string('last_error', 500)->nullable();
            $table->timestamp('done_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('deferred_tasks');
    }
};
