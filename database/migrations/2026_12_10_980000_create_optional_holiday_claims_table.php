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
     * Optional holidays an employee chose to take (ATT-29).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('optional_holiday_claims')) {
            return;
        }

        Schema::connection('admin')->create('optional_holiday_claims', function (Blueprint $table) {
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignId('company_holiday_id')->constrained('company_holidays')->cascadeOnDelete();
            $table->timestamps();
            $table->primary(['employee_id', 'company_holiday_id']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('optional_holiday_claims');
    }
};
