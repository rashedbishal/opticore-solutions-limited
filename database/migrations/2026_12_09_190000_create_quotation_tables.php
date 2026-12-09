<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Quotations (Tier 1 QUO-*): a counselor prices an order request; every
     * change after sending is a new version the client approves again. Money is
     * fixed decimal plus a currency code (Tier 0 ARC-19 B). Approving creates a
     * ServiceOrder (Tier 0 ARC-16 A) and leaves the payment tables alone.
     */
    public function up(): void
    {
        Schema::create('quotations', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('reference', 24)->unique(); // QT-2026-00001
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignUlid('order_request_id')->nullable()->constrained('order_requests')->nullOnDelete();
            $table->unsignedInteger('current_version')->default(1);
            $table->string('status', 20)->default('draft'); // draft|pending_approval|sent|approved|rejected|expired
            // Counselors are staff in the admin database: id and name snapshot, no foreign key.
            $table->unsignedBigInteger('created_by_admin_id')->nullable();
            $table->string('created_by_name')->nullable();
            $table->timestamp('renewal_requested_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->timestamp('decided_at')->nullable();
            $table->foreignUlid('approved_version_id')->nullable();
            $table->foreignId('decided_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('decided_ip', 45)->nullable();
            $table->string('decided_user_agent', 255)->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'company_id']);
        });

        Schema::create('quotation_versions', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('quotation_id')->constrained('quotations')->cascadeOnDelete();
            $table->unsignedInteger('version');
            $table->string('currency', 3);
            $table->decimal('vat_rate', 5, 2);
            $table->boolean('prices_include_vat');
            $table->decimal('discount_percent', 5, 2)->default(0);
            $table->jsonb('lines'); // [{description, quantity, unit_price, amount}]
            $table->decimal('subtotal', 14, 2);
            $table->decimal('discount_amount', 14, 2);
            $table->decimal('vat_amount', 14, 2);
            $table->decimal('total', 14, 2);
            $table->jsonb('payment_terms'); // [{label, percent}] adding up to 100
            $table->text('terms')->nullable();
            $table->text('notes')->nullable();
            $table->unsignedSmallInteger('estimated_delivery_days')->nullable();
            $table->unsignedSmallInteger('valid_days');
            $table->date('valid_until')->nullable(); // set when sent
            $table->foreignUlid('approval_request_id')->nullable()->constrained('approval_requests')->nullOnDelete();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();

            $table->unique(['quotation_id', 'version']);
        });

        Schema::create('service_orders', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('reference', 24)->unique(); // SO-2026-00001
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignUlid('quotation_id')->unique()->constrained('quotations')->cascadeOnDelete();
            $table->foreignUlid('quotation_version_id')->constrained('quotation_versions')->cascadeOnDelete();
            $table->foreignUlid('order_request_id')->nullable()->constrained('order_requests')->nullOnDelete();
            $table->string('currency', 3);
            $table->decimal('total', 14, 2);
            $table->jsonb('payment_terms');
            $table->string('status', 16)->default('confirmed');
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('service_orders');
        Schema::dropIfExists('quotation_versions');
        Schema::dropIfExists('quotations');
    }
};
