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
     * One-off changes to a month's pay that an admin decides (PAY-08). Kept
     * apart from payslips so working the month out again does not lose them.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('payroll_adjustments')) {
            return;
        }

        Schema::connection('admin')->create('payroll_adjustments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('payroll_run_id')->constrained('payroll_runs')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('label');
            $table->decimal('amount', 12, 2); // negative takes money off
            $table->string('added_by_name')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('payroll_adjustments');
    }
};
