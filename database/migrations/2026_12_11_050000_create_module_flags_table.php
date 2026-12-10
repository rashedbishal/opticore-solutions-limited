<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Switching a whole admin module off while it is unfinished (ARC-03).
     * A module with no row is on.
     */
    public function up(): void
    {
        if (Schema::hasTable('module_flags')) {
            return;
        }

        Schema::create('module_flags', function (Blueprint $table) {
            $table->string('module', 40)->primary();
            $table->boolean('enabled')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('module_flags');
    }
};
