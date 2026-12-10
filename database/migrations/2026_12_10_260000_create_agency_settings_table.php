<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Values a Super Admin can change without a deploy. Anything not stored
     * here falls back to the value in config/*.php.
     */
    public function up(): void
    {
        if (Schema::hasTable('agency_settings')) {
            return;
        }

        Schema::create('agency_settings', function (Blueprint $table) {
            $table->string('key', 80)->primary();
            $table->string('value', 255);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('agency_settings');
    }
};
