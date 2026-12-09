<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A client's unfinished order form for one service (Tier 1 CAT-12 to
     * CAT-15). Owned by a company; bound to the published form version it was
     * last opened with.
     */
    public function up(): void
    {
        Schema::create('order_drafts', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignUlid('service_id')->constrained('services')->cascadeOnDelete();
            $table->foreignUlid('service_form_version_id')->constrained('service_form_versions')->cascadeOnDelete();
            $table->jsonb('answers')->nullable();
            $table->timestamp('last_saved_at');
            $table->timestamp('expires_at')->index();
            $table->timestamp('reminded_day_23_at')->nullable();
            $table->timestamp('reminded_day_29_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['company_id', 'deleted_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_drafts');
    }
};
