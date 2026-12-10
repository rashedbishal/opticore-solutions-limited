<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * BDT per one unit of the invoice's currency, entered by finance and frozen
     * when the invoice is issued (QUO-08).
     */
    public function up(): void
    {
        if (Schema::hasColumn('invoices', 'exchange_rate')) {
            return;
        }

        Schema::table('invoices', function (Blueprint $table) {
            $table->decimal('exchange_rate', 14, 6)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn('exchange_rate');
        });
    }
};
