<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Time spent waiting for the client is tracked and left out of deadlines
     * (PRJ-12); the client is reminded meanwhile (PRJ-11).
     */
    public function up(): void
    {
        if (Schema::hasColumn('projects', 'waiting_on_client_since')) {
            return;
        }

        Schema::table('projects', function (Blueprint $table) {
            $table->date('waiting_on_client_since')->nullable();
            $table->string('waiting_for', 255)->nullable();
            $table->date('client_reminded_on')->nullable();
            $table->unsignedSmallInteger('client_wait_days')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['waiting_on_client_since', 'waiting_for', 'client_reminded_on', 'client_wait_days']);
        });
    }
};
