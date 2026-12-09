<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A finished order form a client has sent. Every request goes to a
     * counselor first (Tier 1 CAT-19 C), who prepares the quotation. The form
     * version and answers are frozen here.
     */
    public function up(): void
    {
        Schema::create('order_requests', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('reference', 24)->unique(); // REQ-2026-00001
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignUlid('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignUlid('service_form_version_id')->constrained('service_form_versions')->cascadeOnDelete();
            $table->jsonb('answers');
            $table->string('status', 16)->default('new'); // new | assigned | closed
            $table->boolean('is_quick_response')->default(false);
            $table->foreignId('submitted_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('submitted_at');
            // Counselors are staff in the admin database: id and name snapshot, no foreign key.
            $table->unsignedBigInteger('counselor_admin_id')->nullable()->index();
            $table->string('counselor_name')->nullable();
            $table->timestamp('assigned_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['status', 'submitted_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_requests');
    }
};
