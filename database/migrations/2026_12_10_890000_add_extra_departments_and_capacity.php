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
     * Departments someone belongs to besides their main one (ORG-08), and the
     * hours a week they can take on (ATT-32).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('employee_departments')) {
            return;
        }

        Schema::connection('admin')->create('employee_departments', function (Blueprint $table) {
            $table->foreignId('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignId('department_id')->constrained('departments')->cascadeOnDelete();
            $table->primary(['employee_id', 'department_id']);
        });

        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->unsignedSmallInteger('weekly_capacity_hours')->nullable(); // null = the agency's usual figure
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('employee_departments');
        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->dropColumn('weekly_capacity_hours');
        });
    }
};
