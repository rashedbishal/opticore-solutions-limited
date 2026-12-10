<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Cancellations and refunds are manual, with a reason (QUO-25). The money
     * itself is returned outside the system; this records it.
     */
    public function up(): void
    {
        if (Schema::hasTable('order_refunds')) {
            return;
        }

        Schema::table('service_orders', function (Blueprint $table) {
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancellation_reason', 500)->nullable();
            $table->string('cancelled_by_name')->nullable();
        });

        Schema::create('order_refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('service_order_id')->constrained('service_orders')->cascadeOnDelete();
            $table->decimal('amount', 14, 2);
            $table->date('refunded_on');
            $table->string('method', 16); // cash | bank_transfer | online
            $table->string('reason', 500);
            $table->string('recorded_by_name')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_refunds');
        Schema::table('service_orders', function (Blueprint $table) {
            $table->dropColumn(['cancelled_at', 'cancellation_reason', 'cancelled_by_name']);
        });
    }
};
