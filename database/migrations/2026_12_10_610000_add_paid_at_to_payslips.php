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
     * Cash salaries are ticked off one by one as they are handed over (PAY-10).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('payslips', 'cash_paid_at')) {
            return;
        }

        Schema::connection('admin')->table('payslips', function (Blueprint $table) {
            $table->timestamp('cash_paid_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('payslips', function (Blueprint $table) {
            $table->dropColumn('cash_paid_at');
        });
    }
};
