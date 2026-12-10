<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Remembers which alert went out for what, so each is sent once.
     */
    public function up(): void
    {
        if (Schema::hasTable('project_alert_log')) {
            return;
        }

        Schema::create('project_alert_log', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 32);
            $table->string('subject_id', 40);
            $table->timestamp('sent_at');

            $table->unique(['kind', 'subject_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_alert_log');
    }
};
