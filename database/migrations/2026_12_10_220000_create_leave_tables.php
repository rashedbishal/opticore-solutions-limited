<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * Leave (ATT-17 to ATT-24): a Jan-Dec leave year, a fixed yearly allowance
     * per employment type, requests approved by the direct manager (a Super
     * Admin for Team Leaders), and cancelling approved leave needs HR.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('leave_requests')) {
            return;
        }

        Schema::connection('admin')->table('attendance_settings', function (Blueprint $table) {
            $table->decimal('leave_min_unit', 3, 1)->default(0.5)->after('grace_minutes'); // 0.5 or 1
        });

        Schema::connection('admin')->create('leave_types', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::connection('admin')->create('leave_entitlements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employment_type_id')->constrained('employment_types')->cascadeOnDelete();
            $table->foreignId('leave_type_id')->constrained('leave_types')->cascadeOnDelete();
            $table->decimal('days', 5, 1);
            $table->timestamps();

            $table->unique(['employment_type_id', 'leave_type_id']);
        });

        Schema::connection('admin')->create('leave_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignId('leave_type_id')->constrained('leave_types');
            $table->date('from_date');
            $table->date('to_date');
            $table->decimal('days', 5, 1);
            $table->boolean('half_day')->default(false);
            $table->string('reason', 500)->nullable();
            $table->string('status', 16)->default('pending'); // pending | approved | rejected | cancelled | cancel_requested
            $table->string('approval_request_id', 26)->nullable();
            $table->string('cancel_approval_request_id', 26)->nullable();
            $table->timestamps();

            $table->index(['employee_id', 'from_date']);
        });

        $now = now();
        DB::connection('admin')->table('leave_types')->insert([
            ['name' => 'Annual leave', 'created_at' => $now, 'updated_at' => $now],
            ['name' => 'Sick leave', 'created_at' => $now, 'updated_at' => $now],
            ['name' => 'Casual leave', 'created_at' => $now, 'updated_at' => $now],
        ]);
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('leave_requests');
        Schema::connection('admin')->dropIfExists('leave_entitlements');
        Schema::connection('admin')->dropIfExists('leave_types');
        Schema::connection('admin')->table('attendance_settings', function (Blueprint $table) {
            $table->dropColumn('leave_min_unit');
        });
    }
};
