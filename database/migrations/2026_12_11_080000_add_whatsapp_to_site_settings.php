<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The number the project room's WhatsApp button opens (COM-03).
     */
    public function up(): void
    {
        if (Schema::hasColumn('site_settings', 'whatsapp_number')) {
            return;
        }

        Schema::table('site_settings', function (Blueprint $table) {
            $table->string('whatsapp_number', 32)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('site_settings', function (Blueprint $table) {
            $table->dropColumn('whatsapp_number');
        });
    }
};
