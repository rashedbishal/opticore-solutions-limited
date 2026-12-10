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
     * Attendance corrections (ATT-11: Team Leader, then HR) and field-work days
     * (ATT-15: approved by the Team Leader).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('attendance_requests')) {
            return;
        }

        Schema::connection('admin')->create('attendance_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('kind', 12); // correction | field
            $table->date('work_date');
            $table->string('new_start', 5)->nullable(); // HH:MM, Dhaka time
            $table->string('new_end', 5)->nullable();
            $table->string('reason', 500);
            $table->string('status', 12)->default('pending'); // pending | approved | rejected
            $table->string('approval_request_id', 26)->nullable();
            $table->timestamps();

            $table->index(['employee_id', 'work_date']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('attendance_requests');
    }
};
