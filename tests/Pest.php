<?php

use App\Models\Admin;
use App\Models\Company;
use App\Models\Employee;
use App\Models\Project;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind a different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

/*
|--------------------------------------------------------------------------
| Builders for the AgencyOS tests
|--------------------------------------------------------------------------
|
| Staff, projects and the like need many linked rows. These fill in whatever a
| table requires so a test only states what it cares about.
*/

/**
 * Insert one row, filling every required column the test did not give.
 *
 * @param  array<string, mixed>  $given
 */
function insertRow(string $table, array $given = [], string $connection = 'admin'): int|string
{
    $columns = DB::connection($connection)->select('select column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema = current_schema() and table_name = ?', [$table]);
    $row = [];

    foreach ($columns as $c) {
        $name = $c->column_name;

        if (array_key_exists($name, $given)) {
            $row[$name] = $given[$name];

            continue;
        }

        if ($name === 'id' || $c->is_nullable === 'YES' || $c->column_default !== null) {
            continue;
        }

        $row[$name] = match (true) {
            str_contains($c->data_type, 'int') => 1,
            $c->data_type === 'boolean' => false,
            str_contains($c->data_type, 'timestamp') => now(),
            $c->data_type === 'date' => '2026-01-01',
            in_array($c->data_type, ['json', 'jsonb'], true) => '[]',
            default => Str::random(8),
        };
    }

    if (array_key_exists('id', $given)) {
        DB::connection($connection)->table($table)->insert($row);

        return $given['id'];
    }

    return DB::connection($connection)->table($table)->insertGetId($row);
}

/**
 * A staff account with an employee record.
 *
 * @param  array<string, mixed>  $admin
 * @param  array<string, mixed>  $employee
 * @return array{0: Admin, 1: Employee}
 */
function staffMember(array $admin = [], array $employee = [], ?int $departmentId = null): array
{
    $account = Admin::factory()->create($admin + ['is_super_admin' => false, 'full_access' => false]);
    $id = insertRow('employees', $employee + [
        'admin_id' => $account->getKey(),
        'department_id' => $departmentId ?? insertRow('departments'),
        'designation_id' => insertRow('designations'),
        'employment_type_id' => insertRow('employment_types'),
        'status' => 'active',
        'full_name' => 'Staff '.Str::random(4),
    ]);

    return [$account, Employee::query()->findOrFail($id)];
}

/**
 * A project with one approved sub-project in the given department and one task.
 *
 * @return array{project: Project, sub: string, task: string, status: int, order: string}
 */
function projectWithTask(?int $departmentId = null, array $project = [], float|string $orderTotal = '1000.00'): array
{
    DB::statement('SET session_replication_role = replica');

    $company = $project['company_id'] ?? Company::factory()->create()->id;
    $status = DB::table('project_statuses')->value('id') ?? DB::table('project_statuses')->insertGetId(['name' => 'New', 'sort_order' => 1, 'is_finished' => false, 'created_at' => now(), 'updated_at' => now()]);
    $order = (string) Str::ulid();
    DB::table('service_orders')->insert(['id' => $order, 'reference' => 'SO-'.random_int(1000, 99999), 'company_id' => $company, 'quotation_id' => (string) Str::ulid(), 'quotation_version_id' => (string) Str::ulid(), 'currency' => 'BDT', 'total' => $orderTotal, 'payment_terms' => '[]', 'created_at' => now(), 'updated_at' => now()]);
    $projectId = (string) Str::ulid();
    DB::table('projects')->insert($project + ['id' => $projectId, 'reference' => 'PRJ-'.random_int(1000, 99999), 'company_id' => $company, 'service_order_id' => $order, 'name' => 'Test project', 'status_id' => $status, 'created_at' => now(), 'updated_at' => now()]);
    $sub = (string) Str::ulid();
    DB::table('sub_projects')->insert(['id' => $sub, 'project_id' => $projectId, 'name' => 'Sub', 'department_id' => $departmentId ?? insertRow('departments'), 'approval' => 'approved', 'created_at' => now(), 'updated_at' => now()]);
    $task = (string) Str::ulid();
    DB::table('project_tasks')->insert(['id' => $task, 'sub_project_id' => $sub, 'title' => 'Edit reel', 'status_id' => $status, 'estimated_hours' => 2, 'created_at' => now(), 'updated_at' => now()]);

    return ['project' => Project::withoutGlobalScopes()->findOrFail($projectId), 'sub' => $sub, 'task' => $task, 'status' => (int) $status, 'order' => $order];
}
