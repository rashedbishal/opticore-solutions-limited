<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * What the NBR Mushak-6.3 tax challan asks for. The seller's details are filled in from Website settings once the
     * company is VAT registered; a client company may give its own BIN (optional).
     */
    public function up(): void
    {
        Schema::table('site_settings', function (Blueprint $table) {
            $table->string('bin', 32)->nullable();
            $table->string('legal_name')->nullable();
            $table->text('challan_address')->nullable();
            $table->string('responsible_name')->nullable();
            $table->string('responsible_designation')->nullable();
        });

        Schema::table('companies', function (Blueprint $table) {
            $table->string('bin', 32)->nullable()->after('address');
        });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn('bin');
        });

        Schema::table('site_settings', function (Blueprint $table) {
            $table->dropColumn(['bin', 'legal_name', 'challan_address', 'responsible_name', 'responsible_designation']);
        });
    }
};
