<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Closing a year of the books: nothing can be posted on or before the
     * locked date (FIN-04). One row per lock or reopening, newest wins.
     */
    public function up(): void
    {
        if (Schema::hasTable('books_locks')) {
            return;
        }

        Schema::create('books_locks', function (Blueprint $table) {
            $table->id();
            $table->date('locked_through')->nullable(); // null = reopened, nothing locked
            $table->string('by_name');
            $table->string('reason', 500)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('books_locks');
    }
};
