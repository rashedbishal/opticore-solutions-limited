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

    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('payroll_runs', 'festival_bonus')) {
            return;
        }

        Schema::connection('admin')->table('payroll_runs', function (Blueprint $table) {
            $table->boolean('festival_bonus')->default(false);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('payroll_runs', function (Blueprint $table) {
            $table->dropColumn('festival_bonus');
        });
    }
};
