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
     * Attendance (ATT-01, 02, 04, 05, 10): signing in starts the working day, an
     * end-work button (or the office end time) ends it, and sign-in is limited
     * to office IP addresses plus approved remote days.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('attendance_records')) {
            return;
        }

        Schema::connection('admin')->create('attendance_settings', function (Blueprint $table) {
            $table->id();
            $table->string('office_start', 5)->default('09:00');
            $table->string('office_end', 5)->default('18:00');
            $table->unsignedSmallInteger('grace_minutes')->default(10);
            $table->text('office_ips')->nullable(); // one address or range per line; empty = no restriction
            $table->json('weekly_off_days'); // 0 = Sunday ... 6 = Saturday
            $table->timestamps();
        });

        Schema::connection('admin')->create('attendance_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('work_date'); // in Asia/Dhaka
            $table->timestamp('started_at');
            $table->timestamp('ended_at')->nullable();
            $table->string('start_ip', 45)->nullable();
            $table->string('start_source', 8); // office | remote | open (no IP rule set)
            $table->string('ended_by', 8)->nullable(); // employee | system
            $table->unsignedSmallInteger('late_minutes')->default(0);
            $table->boolean('is_off_day')->default(false);
            $table->timestamps();

            $table->unique(['employee_id', 'work_date']);
        });

        Schema::connection('admin')->create('remote_work_days', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->date('work_date');
            $table->string('approved_by_name')->nullable();
            $table->timestamps();

            $table->unique(['employee_id', 'work_date']);
        });

        DB::connection('admin')->table('attendance_settings')->insert(['weekly_off_days' => json_encode([5]), 'created_at' => now(), 'updated_at' => now()]);
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('remote_work_days');
        Schema::connection('admin')->dropIfExists('attendance_records');
        Schema::connection('admin')->dropIfExists('attendance_settings');
    }
};
