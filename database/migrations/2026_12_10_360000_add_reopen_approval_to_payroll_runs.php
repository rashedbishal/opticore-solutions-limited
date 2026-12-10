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
        if (Schema::connection('admin')->hasColumn('payroll_runs', 'reopen_approval_request_id')) {
            return;
        }

        Schema::connection('admin')->table('payroll_runs', function (Blueprint $table) {
            $table->string('reopen_approval_request_id', 26)->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('payroll_runs', function (Blueprint $table) {
            $table->dropColumn('reopen_approval_request_id');
        });
    }
};
