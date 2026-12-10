<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Which actions need a written reason; Super Admins choose them (SA-03).
     */
    public function up(): void
    {
        if (Schema::hasTable('reason_requirements')) {
            return;
        }

        Schema::create('reason_requirements', function (Blueprint $table) {
            $table->string('route', 80)->primary();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reason_requirements');
    }
};
