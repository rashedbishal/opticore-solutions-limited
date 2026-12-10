<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Vendors, the bills they send and what has been paid on them (FIN-12).
     */
    public function up(): void
    {
        if (Schema::hasTable('vendors')) {
            return;
        }

        Schema::create('vendors', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('contact')->nullable();
            $table->string('notes')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('vendor_bills', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignId('vendor_id')->constrained('vendors');
            $table->string('bill_number')->nullable(); // the vendor's own number
            $table->string('description', 255);
            $table->decimal('amount', 12, 2);
            $table->decimal('paid', 12, 2)->default(0);
            $table->date('issued_on');
            $table->date('due_on')->nullable();
            $table->string('status', 8)->default('unpaid'); // unpaid | partial | paid | void
            $table->string('file_path')->nullable();
            $table->timestamps();

            $table->index(['status', 'due_on']);
        });

        Schema::create('vendor_payments', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('vendor_bill_id')->constrained('vendor_bills')->cascadeOnDelete();
            $table->decimal('amount', 12, 2);
            $table->date('paid_on');
            $table->string('method', 16); // cash | bank_transfer | other
            $table->string('note')->nullable();
            $table->string('recorded_by_name')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vendor_payments');
        Schema::dropIfExists('vendor_bills');
        Schema::dropIfExists('vendors');
    }
};
