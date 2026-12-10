<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Invoices for a ServiceOrder, one per step of its payment schedule (Tier 1
     * BIL-05 A: created automatically, staff review before sending). The
     * number comes from a gap-free series and is only given when the invoice
     * is issued (BIL-02 A), so drafts never use a number. Payments are
     * recorded by accounts: online, bank transfer or cash (BIL-01), and a
     * client who withholds tax pays less and sends a certificate (BIL-04 A).
     * These tables are separate from the existing SSLCommerz order and
     * transaction records (Tier 0 ARC-16 A).
     */
    public function up(): void
    {
        Schema::create('document_sequences', function (Blueprint $table) {
            $table->id();
            $table->string('prefix', 8);
            $table->unsignedSmallInteger('year');
            $table->unsignedInteger('last_number')->default(0);
            $table->unique(['prefix', 'year']);
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('reference', 24)->nullable()->unique(); // INV-2026-00001, set when issued
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignUlid('service_order_id')->constrained('service_orders')->cascadeOnDelete();
            $table->unsignedSmallInteger('position'); // step of the payment schedule
            $table->string('label');
            $table->string('currency', 3);
            $table->decimal('percent', 5, 2);
            $table->decimal('amount', 14, 2); // what the client owes, VAT included
            $table->decimal('vat_amount', 14, 2); // the VAT inside that amount
            $table->decimal('paid_amount', 14, 2)->default(0); // money received
            $table->decimal('tax_withheld_amount', 14, 2)->default(0); // kept by the client as tax, with a certificate
            $table->string('status', 16)->default('draft'); // draft|issued|partially_paid|paid|void
            $table->date('due_on')->nullable();
            $table->timestamp('issued_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['service_order_id', 'position']);
            $table->index(['status', 'due_on']);
        });

        Schema::create('invoice_payments', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('receipt_reference', 24)->unique(); // REC-2026-00001
            $table->foreignUlid('invoice_id')->constrained('invoices')->cascadeOnDelete();
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('method', 16); // cash | bank_transfer | online
            $table->decimal('amount', 14, 2); // money received
            $table->decimal('tax_withheld', 14, 2)->default(0);
            $table->date('received_on');
            $table->string('note')->nullable();
            $table->string('certificate_path')->nullable();
            // Accounts staff are in the admin database: id and name snapshot, no foreign key.
            $table->unsignedBigInteger('recorded_by_admin_id')->nullable();
            $table->string('recorded_by_name')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_payments');
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('document_sequences');
    }
};
