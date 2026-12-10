<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Staff expenses (FIN-08 to FIN-10): any employee submits, the Team Leader
     * approves, then accounts. A receipt is needed above a set amount and a
     * likely duplicate is flagged for the approver. Lives in the main database
     * with the books (FIN-02); employees are admin ids with no foreign key.
     */
    public function up(): void
    {
        if (Schema::hasTable('expenses')) {
            return;
        }

        Schema::create('expense_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('expenses', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('reference', 24)->unique(); // EXP-2026-00001
            $table->unsignedBigInteger('employee_id');
            $table->string('employee_name');
            $table->foreignId('expense_category_id')->constrained('expense_categories');
            $table->decimal('amount', 12, 2);
            $table->date('spent_on');
            $table->string('description', 500);
            $table->string('receipt_path')->nullable();
            $table->string('status', 12)->default('pending'); // pending | approved | rejected | reimbursed
            $table->string('duplicate_warning')->nullable();
            $table->string('approval_request_id', 26)->nullable();
            $table->timestamp('reimbursed_at')->nullable();
            $table->timestamps();

            $table->index(['employee_id', 'status']);
        });

        $now = now();
        DB::table('expense_categories')->insert(array_map(fn (string $n): array => ['name' => $n, 'created_at' => $now, 'updated_at' => $now], ['Travel', 'Meals', 'Software and tools', 'Office supplies', 'Client entertainment', 'Other']));
    }

    public function down(): void
    {
        Schema::dropIfExists('expenses');
        Schema::dropIfExists('expense_categories');
    }
};
