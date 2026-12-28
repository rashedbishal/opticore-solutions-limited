<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
 * People & structure: indexes for the columns records are looked up and removed by, and an employee record that can no
 * longer vanish with its sign-in account.
 */
return new class extends Migration
{
    private const ADMIN = [
        'attendance_requests' => ['approval_request_id'],
        'department_year_winners' => ['department_id', 'employee_id'],
        'employee_documents' => ['document_template_id'],
        'employees' => ['designation_id', 'employment_type_id'],
        'evaluation_criteria' => ['department_id'],
        'evaluation_participants' => ['marker_employee_id'],
        'evaluation_scores' => ['criterion_id'],
        'evaluations' => ['evaluator_admin_id'],
        'leave_entitlements' => ['leave_type_id'],
        'leave_requests' => ['approval_request_id', 'cancel_approval_request_id'],
        'offboardings' => ['started_by_admin_id'],
        'optional_holiday_claims' => ['company_holiday_id'],
        'payroll_adjustments' => ['employee_id'],
        'payroll_runs' => ['approval_request_id', 'reopen_approval_request_id'],
        'policy_acknowledgements' => ['employee_id'],
        'profile_change_requests' => ['employee_id'],
        'profile_field_values' => ['employee_id'],
    ];

    private const MAIN = [
        'meal_cancellations' => ['cancelled_by_admin_id'],
        'meal_holidays' => ['created_by_admin_id'],
        'meal_items' => ['set_by_admin_id'],
        'meal_selections' => ['admin_id', 'overridden_by_admin_id'],
    ];

    public function up(): void
    {
        foreach ([['admin', self::ADMIN], [null, self::MAIN]] as [$connection, $tables]) {
            foreach ($tables as $table => $columns) {
                // (only what is missing: a run that stopped half way can simply be run again, because Laravel's
                // transaction around a migration covers the main database only)
                $missing = array_filter($columns, fn (string $column): bool => ! Schema::connection($connection)->hasIndex($table, [$column]));

                Schema::connection($connection)->table($table, function (Blueprint $blueprint) use ($missing): void {
                    foreach ($missing as $column) {
                        $blueprint->index($column);
                    }
                });
            }
        }

        Schema::connection('admin')->table('employees', function (Blueprint $table): void {
            $table->dropForeign(['admin_id']);
            $table->foreign('admin_id')->references('id')->on('admins')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('employees', function (Blueprint $table): void {
            $table->dropForeign(['admin_id']);
            $table->foreign('admin_id')->references('id')->on('admins')->cascadeOnDelete();
        });

        foreach ([['admin', self::ADMIN], [null, self::MAIN]] as [$connection, $tables]) {
            foreach ($tables as $table => $columns) {
                Schema::connection($connection)->table($table, function (Blueprint $blueprint) use ($columns): void {
                    foreach ($columns as $column) {
                        $blueprint->dropIndex([$column]);
                    }
                });
            }
        }
    }
};
