<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Petty cash (FIN-13): money put into the box and money spent from it.
     */
    public function up(): void
    {
        if (Schema::hasTable('petty_cash_entries')) {
            return;
        }

        Schema::create('petty_cash_entries', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 6); // topup | spend
            $table->decimal('amount', 12, 2);
            $table->date('entry_on');
            $table->string('description', 255);
            $table->string('recorded_by_name')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('petty_cash_entries');
    }
};
