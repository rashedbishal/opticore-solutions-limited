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

    /** Indexes the HR screens, payroll and the staff portal filter by (index name => table and columns). */
    private const INDEXES = [
        'attendance_breaks_record_idx' => ['attendance_breaks', 'attendance_record_id'],
        'attendance_records_work_date_idx' => ['attendance_records', 'work_date'],
        'attendance_requests_status_idx' => ['attendance_requests', 'status, work_date'],
        'payslips_employee_idx' => ['payslips', 'employee_id'],
        'pay_items_employee_idx' => ['pay_items', 'employee_id'],
        'salary_advances_employee_status_idx' => ['salary_advances', 'employee_id, status'],
        'payroll_adjustments_run_employee_idx' => ['payroll_adjustments', 'payroll_run_id, employee_id'],
        'employees_reports_to_idx' => ['employees', 'reports_to_employee_id'],
        'employees_status_idx' => ['employees', 'status'],
        'employee_departments_department_idx' => ['employee_departments', 'department_id'],
        'employee_secondary_managers_manager_idx' => ['employee_secondary_managers', 'manager_employee_id'],
        'leave_requests_status_idx' => ['leave_requests', 'status'],
        'leave_requests_type_idx' => ['leave_requests', 'leave_type_id'],
        'evaluation_scores_evaluation_idx' => ['evaluation_scores', 'evaluation_id'],
        'offboarding_items_offboarding_idx' => ['offboarding_items', 'offboarding_id'],
        'employee_documents_employee_idx' => ['employee_documents', 'employee_id'],
    ];

    /** History tables: deleting an employee (or login) must be refused, not wipe pay, attendance, leave or evaluations. */
    private const HISTORY = ['payslips', 'salaries', 'salary_advances', 'payroll_adjustments', 'attendance_records', 'leave_requests', 'evaluations', 'offboardings'];

    public function up(): void
    {
        $db = DB::connection('admin');

        // An emergency suspension (mother admin) can only be lifted by the mother admin.
        if (! Schema::connection('admin')->hasColumn('admins', 'emergency_suspended')) {
            Schema::connection('admin')->table('admins', fn (Blueprint $table) => $table->boolean('emergency_suspended')->default(false));
        }

        foreach (self::INDEXES as $name => [$table, $columns]) {
            if (Schema::connection('admin')->hasTable($table)) {
                $db->statement("create index if not exists {$name} on {$table} ({$columns})");
            }
        }

        // One open leaving process per person (skipped when old data already breaks the rule).
        $duplicates = $db->selectOne("select count(*) c from (select employee_id from offboardings where status = 'open' group by employee_id having count(*) > 1) d")->c;

        if ($duplicates === 0) {
            $db->statement("create unique index if not exists offboardings_one_open_idx on offboardings (employee_id) where status = 'open'");
        }

        foreach (self::HISTORY as $table) {
            $db->statement("alter table {$table} drop constraint if exists {$table}_employee_id_foreign");
            $db->statement("alter table {$table} add constraint {$table}_employee_id_foreign foreign key (employee_id) references employees(id) on delete restrict");
        }
    }

    public function down(): void
    {
        $db = DB::connection('admin');

        foreach (self::HISTORY as $table) {
            $db->statement("alter table {$table} drop constraint if exists {$table}_employee_id_foreign");
            $db->statement("alter table {$table} add constraint {$table}_employee_id_foreign foreign key (employee_id) references employees(id) on delete cascade");
        }

        $db->statement('drop index if exists offboardings_one_open_idx');

        foreach (array_keys(self::INDEXES) as $name) {
            $db->statement("drop index if exists {$name}");
        }

        if (Schema::connection('admin')->hasColumn('admins', 'emergency_suspended')) {
            Schema::connection('admin')->table('admins', fn (Blueprint $table) => $table->dropColumn('emergency_suspended'));
        }
    }
};
