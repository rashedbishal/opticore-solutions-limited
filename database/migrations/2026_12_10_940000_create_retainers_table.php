<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Monthly retainer services (QUO-23): each month a draft invoice is made
     * for review, and optionally a work template is applied to the project.
     */
    public function up(): void
    {
        if (Schema::hasTable('retainers')) {
            return;
        }

        Schema::create('retainers', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('service_order_id')->constrained('service_orders')->cascadeOnDelete();
            $table->foreignUlid('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('label', 120);
            $table->decimal('amount', 14, 2);
            $table->decimal('vat_amount', 14, 2)->default(0);
            $table->unsignedBigInteger('project_template_id')->nullable();
            $table->date('starts_on');
            $table->date('ends_on')->nullable();
            $table->boolean('is_active')->default(true);
            $table->string('last_period', 7)->nullable(); // 2026-12
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('retainers');
    }
};
