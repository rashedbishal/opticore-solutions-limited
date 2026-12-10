<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Instant checkout also makes an order and a project (CLI-14): such an
     * order has no quotation, only the website transaction it came from.
     */
    public function up(): void
    {
        if (Schema::hasColumn('service_orders', 'transaction_id')) {
            return;
        }

        Schema::table('service_orders', function (Blueprint $table) {
            $table->string('transaction_id')->nullable()->unique();
            $table->foreignUlid('quotation_id')->nullable()->change();
            $table->foreignUlid('quotation_version_id')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('service_orders', function (Blueprint $table) {
            $table->dropColumn('transaction_id');
        });
    }
};
