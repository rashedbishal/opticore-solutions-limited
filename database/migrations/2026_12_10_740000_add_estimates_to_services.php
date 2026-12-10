<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A price range and delivery range shown to signed-in clients, labelled as
     * estimates (CAT-16, CAT-17).
     */
    public function up(): void
    {
        if (Schema::hasColumn('services', 'price_from')) {
            return;
        }

        Schema::table('services', function (Blueprint $table) {
            $table->unsignedInteger('price_from')->nullable(); // BDT
            $table->unsignedInteger('price_to')->nullable();
            $table->unsignedSmallInteger('days_from')->nullable();
            $table->unsignedSmallInteger('days_to')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn(['price_from', 'price_to', 'days_from', 'days_to']);
        });
    }
};
