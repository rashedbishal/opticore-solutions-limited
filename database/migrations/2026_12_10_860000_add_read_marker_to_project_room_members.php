<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * How far each member has read. Shown to staff only (COM-18).
     */
    public function up(): void
    {
        if (Schema::hasColumn('project_room_members', 'last_read_message_id')) {
            return;
        }

        Schema::table('project_room_members', function (Blueprint $table) {
            $table->unsignedBigInteger('last_read_message_id')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('project_room_members', function (Blueprint $table) {
            $table->dropColumn('last_read_message_id');
        });
    }
};
