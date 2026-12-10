<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Project budgets (FIN-07: direct spending only; FIN-11: warn on overrun,
     * extra budget needs approval).
     */
    public function up(): void
    {
        if (Schema::hasTable('project_budget_requests')) {
            return;
        }

        Schema::table('projects', function (Blueprint $table) {
            $table->decimal('budget', 14, 2)->nullable();
        });

        Schema::table('expenses', function (Blueprint $table) {
            $table->foreignUlid('project_id')->nullable()->constrained('projects')->nullOnDelete();
        });

        Schema::table('vendor_bills', function (Blueprint $table) {
            $table->foreignUlid('project_id')->nullable()->constrained('projects')->nullOnDelete();
        });

        Schema::create('project_budget_requests', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
            $table->decimal('extra', 14, 2);
            $table->string('reason', 255);
            $table->string('status', 10)->default('pending'); // pending | approved | rejected
            $table->string('requested_by_name')->nullable();
            $table->string('approval_request_id', 26)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_budget_requests');
        Schema::table('vendor_bills', fn (Blueprint $table) => $table->dropConstrainedForeignId('project_id'));
        Schema::table('expenses', fn (Blueprint $table) => $table->dropConstrainedForeignId('project_id'));
        Schema::table('projects', fn (Blueprint $table) => $table->dropColumn('budget'));
    }
};
