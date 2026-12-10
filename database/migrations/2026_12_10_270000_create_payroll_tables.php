<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * Payroll (M19). Salaries stay in the isolated admin database. One gross
     * amount per person with a dated history (PAY-01), BDT only (PAY-14),
     * configurable allowances and deductions (PAY-03), pay by calendar days
     * (PAY-08) and absence pay cut by formula (ATT-31).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('payroll_runs')) {
            return;
        }

        Schema::connection('admin')->create('salaries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->decimal('gross', 12, 2);
            $table->date('effective_from');
            $table->string('pay_method', 8)->default('bank'); // bank | cash | both
            $table->string('note')->nullable();
            $table->timestamps();

            $table->index(['employee_id', 'effective_from']);
        });

        Schema::connection('admin')->create('pay_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('name');
            $table->string('kind', 10); // allowance | deduction
            $table->decimal('amount', 12, 2);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::connection('admin')->create('payroll_runs', function (Blueprint $table) {
            $table->id();
            $table->string('period', 7)->unique(); // the month being paid, 2026-11
            $table->string('status', 10)->default('draft'); // draft | approved | paid
            $table->string('created_by_name')->nullable();
            $table->string('approval_request_id', 26)->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });

        Schema::connection('admin')->create('payslips', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_run_id')->constrained('payroll_runs')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->decimal('gross', 12, 2);
            $table->unsignedSmallInteger('days_in_month');
            $table->unsignedSmallInteger('days_employed');
            $table->decimal('unpaid_absence_days', 5, 1)->default(0);
            $table->decimal('absence_deduction', 12, 2)->default(0);
            $table->decimal('allowances', 12, 2)->default(0);
            $table->decimal('deductions', 12, 2)->default(0);
            $table->decimal('net', 12, 2);
            $table->string('pay_method', 8);
            $table->json('lines');
            $table->timestamps();

            $table->unique(['payroll_run_id', 'employee_id']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('payslips');
        Schema::connection('admin')->dropIfExists('payroll_runs');
        Schema::connection('admin')->dropIfExists('pay_items');
        Schema::connection('admin')->dropIfExists('salaries');
    }
};
