<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One row per try at paying an invoice online. Kept apart from the shop's
     * orders/transactions tables so the old SSLCommerz checkout is untouched.
     */
    public function up(): void
    {
        if (Schema::hasTable('invoice_payment_attempts')) {
            return;
        }

        Schema::create('invoice_payment_attempts', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('tran_id', 40)->unique();
            $table->foreignUlid('invoice_id')->constrained('invoices')->cascadeOnDelete();
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->decimal('amount', 14, 2);
            $table->string('currency', 3);
            $table->string('status', 16)->default('started'); // started | paid | failed | cancelled | needs_review
            $table->string('val_id')->nullable();
            $table->string('bank_tran_id')->nullable();
            $table->foreignUlid('invoice_payment_id')->nullable()->constrained('invoice_payments')->nullOnDelete();
            $table->string('failure_reason')->nullable();
            $table->timestamps();

            $table->index(['invoice_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_payment_attempts');
    }
};
