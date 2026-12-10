<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Disputed invoices pause chasing (BIL-10); credit notes reduce what is
     * owed, with approval above a limit (BIL-12).
     */
    public function up(): void
    {
        if (Schema::hasTable('credit_notes')) {
            return;
        }

        Schema::table('invoices', function (Blueprint $table) {
            $table->decimal('credited_amount', 14, 2)->default(0);
            $table->timestamp('disputed_at')->nullable();
            $table->string('disputed_reason', 500)->nullable();
        });

        Schema::create('credit_notes', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('reference', 24)->nullable()->unique(); // CN-2026-00001, once applied
            $table->foreignUlid('invoice_id')->constrained('invoices')->cascadeOnDelete();
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->decimal('amount', 14, 2);
            $table->string('reason', 500);
            $table->string('status', 10)->default('pending'); // pending | applied | rejected
            $table->string('created_by_name')->nullable();
            $table->string('approval_request_id', 26)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('credit_notes');
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn(['credited_amount', 'disputed_at', 'disputed_reason']);
        });
    }
};
