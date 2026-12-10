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
     * Bank details for the bank transfer list (PAY-10) and salary advances
     * repaid in monthly instalments (PAY-09).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('salary_advances')) {
            return;
        }

        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->string('bank_name')->nullable();
            $table->text('bank_account_number')->nullable(); // encrypted
        });

        Schema::connection('admin')->create('salary_advances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->decimal('amount', 12, 2);
            $table->decimal('installment', 12, 2);
            $table->decimal('remaining', 12, 2);
            $table->string('note')->nullable();
            $table->string('status', 8)->default('active'); // active | settled
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('salary_advances');
        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->dropColumn(['bank_name', 'bank_account_number']);
        });
    }
};
