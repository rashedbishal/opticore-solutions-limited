<?php

use App\Leads\Models\Lead;
use App\Models\Admin;
use App\Models\Company;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * A page must open even when something it shows about a record is missing (the department of an employee, the company of
 * an invoice, the service of a request). The database normally prevents this, but test data, imports and restored
 * backups can leave such rows, and one of them used to turn a whole list into an error page. The missing part shows as "—".
 */
function withoutLinks(string $table, string|int $id, array $columns, string $connection = 'pgsql'): void
{
    $db = DB::connection($connection);
    // (foreign keys are switched off for this connection, inside the test's own transaction)
    $db->statement('SET session_replication_role = replica');
    $db->table($table)->where('id', $id)->update($columns);
}

const NO_ULID = '01ZZZZZZZZZZZZZZZZZZZZZZZZ';

beforeEach(function () {
    $this->mother = Admin::factory()->create(['is_super_admin' => true]);
    // (foreign keys off for both connections, inside the test's own transaction: the rows below point at nothing)
    DB::connection('pgsql')->statement('SET session_replication_role = replica');
    DB::connection('admin')->statement('SET session_replication_role = replica');
});

it('opens the employee screens when an employee has no department, job title or employment type', function () {
    [$account, $employee] = staffMember();
    withoutLinks('employees', $employee->id, ['department_id' => 999999, 'designation_id' => 999999, 'employment_type_id' => 999999], 'admin');

    foreach (['/admin/employees', '/admin/evaluations', '/admin/projects/workload', "/admin/employees/{$employee->id}/offboarding"] as $url) {
        $this->actingAs($this->mother, 'admin')->get($url)->assertOk();
    }
});

it('opens the staff portal pages of an employee with no department, job title or employment type', function () {
    [$account, $employee] = staffMember();
    withoutLinks('employees', $employee->id, ['department_id' => 999999, 'designation_id' => 999999, 'employment_type_id' => 999999], 'admin');

    foreach (['/staff', '/staff/profile', '/staff/org-chart'] as $url) {
        $this->actingAs($account, 'admin')->get($url)->assertOk();
    }
});

it('opens the leave screens when a request has no person or no leave type', function () {
    [$account, $employee] = staffMember();
    $id = insertRow('leave_requests', ['employee_id' => $employee->id, 'leave_type_id' => insertRow('leave_types'), 'from_date' => '2026-12-01', 'to_date' => '2026-12-02', 'days' => 2, 'status' => 'pending']);
    withoutLinks('leave_requests', $id, ['employee_id' => 999999, 'leave_type_id' => 999999], 'admin');

    $this->actingAs($this->mother, 'admin')->get('/admin/attendance/leave')->assertOk();
    $this->actingAs($account, 'admin')->get('/staff/leave')->assertOk();
});

it('opens the invoice screens when an invoice has no company or no order', function () {
    $company = Company::factory()->create();
    $id = (string) Str::ulid();
    insertRow('invoices', ['id' => $id, 'company_id' => $company->id, 'service_order_id' => (string) Str::ulid(), 'reference' => 'INV-X1', 'status' => 'draft', 'currency' => 'BDT', 'label' => 'Deposit', 'position' => 1, 'percent' => 100, 'amount' => 100, 'vat_amount' => 0], 'pgsql');
    withoutLinks('invoices', $id, ['company_id' => NO_ULID, 'service_order_id' => NO_ULID]);

    $this->actingAs($this->mother, 'admin')->get('/admin/invoices')->assertOk();
    $this->actingAs($this->mother, 'admin')->get("/admin/invoices/{$id}")->assertOk();
});

it('opens the order request screens when a request has no company, service or form', function () {
    $company = Company::factory()->create();
    $id = (string) Str::ulid();
    insertRow('order_requests', ['id' => $id, 'company_id' => $company->id, 'service_id' => (string) Str::ulid(), 'service_form_version_id' => (string) Str::ulid(), 'reference' => 'REQ-X1', 'answers' => '{"budget":"500"}', 'status' => 'new', 'submitted_at' => now()], 'pgsql');
    withoutLinks('order_requests', $id, ['company_id' => NO_ULID, 'service_id' => NO_ULID, 'service_form_version_id' => NO_ULID]);

    foreach (['/admin/order-requests', "/admin/order-requests/{$id}", "/admin/order-requests/{$id}/quotations/create"] as $url) {
        $this->actingAs($this->mother, 'admin')->get($url)->assertOk();
    }
});

it('shows a client their request and drafts even when the service or its form is gone', function () {
    $company = Company::factory()->create();
    $user = User::factory()->create(['company_id' => $company->id]);
    $request = (string) Str::ulid();
    insertRow('order_requests', ['id' => $request, 'company_id' => $company->id, 'service_id' => (string) Str::ulid(), 'service_form_version_id' => (string) Str::ulid(), 'reference' => 'REQ-X2', 'answers' => '{"budget":"500"}', 'status' => 'new', 'submitted_at' => now(), 'submitted_by_user_id' => $user->id], 'pgsql');
    withoutLinks('order_requests', $request, ['service_id' => NO_ULID, 'service_form_version_id' => NO_ULID]);
    $draft = (string) Str::ulid();
    insertRow('order_drafts', ['id' => $draft, 'company_id' => $company->id, 'service_id' => (string) Str::ulid(), 'service_form_version_id' => (string) Str::ulid(), 'answers' => '{}', 'last_saved_at' => now(), 'expires_at' => now()->addDay()], 'pgsql');
    withoutLinks('order_drafts', $draft, ['service_id' => NO_ULID, 'service_form_version_id' => NO_ULID]);

    $this->actingAs($user)->get('/order-requests')->assertOk();
    $this->actingAs($user)->get("/order-requests/{$request}")->assertOk();
    $this->actingAs($user)->get('/order-drafts')->assertOk();
    // a draft that can no longer be filled in is "not found", not an error
    $this->actingAs($user)->get("/order-drafts/{$draft}")->assertNotFound();
})->skip(fn () => ! Schema::hasTable('order_drafts'));

it('opens the project list when a project has no status', function () {
    $built = projectWithTask();
    withoutLinks('projects', $built['project']->id, ['status_id' => 999999]);

    $this->actingAs($this->mother, 'admin')->get('/admin/projects')->assertOk();
});

it('opens a lead whose source is gone', function () {
    $manager = Admin::factory()->leadManager()->create();
    $lead = Lead::factory()->create();
    withoutLinks('leads', $lead->id, ['source_id' => NO_ULID]);

    $this->actingAs($manager, 'admin')->get(route('admin.leads.show', $lead->id))->assertOk();
});

it('refuses, never errors, on an offer whose conversation is gone', function () {
    $client = User::factory()->create();
    $id = insertRow('offers', ['conversation_id' => 1, 'payment_type' => 'single', 'description' => 'x', 'offer_token' => 'orphan-token', 'status' => 'pending'], 'pgsql');
    withoutLinks('offers', $id, ['conversation_id' => 999999]);

    $this->actingAs($client)->get('/offer/orphan-token')->assertForbidden();
});

it('opens the vendor bills when a bill has no vendor', function () {
    insertRow('vendor_bills', ['id' => (string) Str::ulid(), 'vendor_id' => 999999, 'bill_number' => 'B-1', 'description' => 'x', 'amount' => 10, 'status' => 'open', 'due_on' => '2026-12-31', 'currency' => 'BDT'], 'pgsql');

    $this->actingAs($this->mother, 'admin')->get('/admin/expenses/vendors')->assertOk();
});

it('opens the accounting journal when a line has no account', function () {
    $entry = insertRow('journal_entries', ['reference' => 'JE-1', 'entry_on' => '2026-12-01', 'description' => 'x'], 'pgsql');
    insertRow('journal_lines', ['journal_entry_id' => $entry, 'account_id' => 999999, 'debit' => 10, 'credit' => 0], 'pgsql');

    $this->actingAs($this->mother, 'admin')->get('/admin/accounting/journal')->assertOk();
});
