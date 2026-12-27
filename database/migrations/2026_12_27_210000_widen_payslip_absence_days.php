<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * Unpaid days were kept to one decimal, so a quarter day (hourly leave) showed as 0.8 or 0.2. The money was
     * always worked out from the exact figure; this makes the days shown match it.
     */
    public function up(): void
    {
        DB::connection('admin')->statement('alter table payslips alter column unpaid_absence_days type numeric(7,4)');
    }

    public function down(): void
    {
        DB::connection('admin')->statement('alter table payslips alter column unpaid_absence_days type numeric(5,1)');
    }
};
