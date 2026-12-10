<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Who changed which setting, from what to what (ARC-18).
     */
    public function up(): void
    {
        if (Schema::hasTable('setting_changes')) {
            return;
        }

        Schema::create('setting_changes', function (Blueprint $table) {
            $table->id();
            $table->string('key', 80)->index();
            $table->string('old_value', 255)->nullable();
            $table->string('new_value', 255);
            $table->string('changed_by_name')->nullable();
            $table->timestamp('changed_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('setting_changes');
    }
};
