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
     * The password each person chooses for their emailed payslips (PAY-11),
     * stored encrypted.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('employees', 'payslip_password')) {
            return;
        }

        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->text('payslip_password')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->dropColumn('payslip_password');
        });
    }
};
