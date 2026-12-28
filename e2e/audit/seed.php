<?php

/*
 * Fills a THROWAWAY database with data for the responsive audit: long names, big
 * amounts and every state. See README.md here. It refuses any database whose name
 * does not contain "uiaudit" or "_saadman" (a developer's own database).
 */

use App\Leads\Models\Lead;
use App\Models\Admin;
use App\Models\Blog;
use App\Models\Brand;
use App\Models\Contact;
use App\Models\Faq;
use App\Models\JobApplication;
use App\Models\JobListing;
use App\Models\Portfolio;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

foreach (['pgsql', 'admin'] as $c) {
    if (! preg_match('/uiaudit|_saadman/', DB::connection($c)->getDatabaseName())) {
        throw new RuntimeException("Refusing: {$c} is not an audit or personal database.");
    }
    DB::connection($c)->statement('SET session_replication_role = replica');
}

/** Insert a row, filling required columns that were not given. */
$put = function (string $table, array $given = [], string $on = 'pgsql') {
    static $columns = [];
    $columns[$on.$table] ??= DB::connection($on)->select('select column_name n, data_type t, is_nullable u, column_default d, character_maximum_length l from information_schema.columns where table_schema = current_schema() and table_name = ?', [$table]);
    $names = array_column($columns[$on.$table], 'n');
    foreach ($columns[$on.$table] as $c) {
        if ($c->n === 'id' && ! isset($given['id']) && $c->d === null) {
            $given['id'] = (string) Str::ulid();
        }
        if (in_array($c->n, ['created_at', 'updated_at'], true)) {
            $given[$c->n] ??= now()->subDays(random_int(0, 20));
        }
        if (array_key_exists($c->n, $given) || $c->u === 'YES' || $c->d !== null) {
            continue;
        }
        $given[$c->n] = match (true) {
            str_contains($c->t, 'int'), $c->t === 'numeric' => 1,
            $c->t === 'boolean' => false,
            str_contains($c->t, 'timestamp') => now(),
            $c->t === 'date' => now()->toDateString(),
            in_array($c->t, ['json', 'jsonb'], true) => '[]',
            $c->t === 'uuid' => (string) Str::uuid(),
            default => Str::limit(Str::headline($c->n), $c->l ?? 60, ''),
        };
    }
    foreach ($given as $k => $v) {
        if (! in_array($k, $names, true)) {
            throw new RuntimeException("{$table}.{$k} does not exist");
        }
        if (is_array($v)) {
            $given[$k] = json_encode($v);
        }
    }
    DB::connection($on)->table($table)->insert($given);

    return $given['id'] ?? (in_array('id', $names, true) ? DB::connection($on)->table($table)->max('id') : null);
};
$adm = fn (string $t, array $g = []) => $put($t, $g, 'admin');
$day = fn (int $n) => now()->addDays($n)->toDateString();
$hash = Hash::make(env('AUDIT_PASSWORD'));
$lorem = 'The client asked for a second cut with a slower opening, softer music and the new logo in the last three seconds. Please keep the captions inside the safe area.';

DB::table('agency_settings')->updateOrInsert(['key' => 'security.two_factor_required'], ['value' => '0']);
Cache::flush();

// ---- people ----
$mother = Admin::query()->where('is_super_admin', true)->first();
$mother->forceFill(['name' => 'Audit Mother Admin', 'email' => 'audit-admin@example.test', 'password' => $hash, 'password_changed_at' => now()])->save();
$dept = [];
foreach (['Video & Motion Production', 'Creative Design', 'Web & App Engineering', 'Finance'] as $n) {
    $dept[] = DB::connection('admin')->table('departments')->where('name', $n)->value('id') ?? $adm('departments', ['name' => $n, 'is_active' => true]);
}
$type = DB::connection('admin')->table('employment_types')->value('id') ?? $adm('employment_types', ['name' => 'Permanent', 'notice_period_days' => 30]);
$people = ['Mohammad Abdullah Al-Mamun Chowdhury', 'Nusrat Jahan', 'Christopher Montgomery-Featherstonehaugh', 'Tanvir Ahmed', 'Farhana Rahman Priya', 'Li Wei', 'Sadia Islam', 'Rakib Hasan'];
$emp = [];
foreach ($people as $i => $n) {
    $a = Admin::factory()->create(['name' => $n, 'email' => $i === 0 ? 'audit-staff@example.test' : "staff{$i}@example.test", 'password' => $hash, 'is_super_admin' => false, 'full_access' => false, 'password_changed_at' => now()]);
    $emp[] = $adm('employees', ['admin_id' => $a->id, 'employee_code' => 'OSL-'.(1001 + $i), 'full_name' => $n, 'personal_email' => "person{$i}.with.a.long.address@example.test", 'phone' => '+880 1700-00000'.$i, 'department_id' => $dept[$i % 4], 'designation_id' => $adm('designations', ['name' => ['Senior Motion Graphics Designer', 'Editor', 'Lead Engineer', 'Accountant'][$i % 4].($i > 3 ? ' II' : '')]), 'employment_type_id' => $type, 'reports_to_employee_id' => $emp[0] ?? null, 'joined_on' => $day(-400 + $i * 30), 'status' => 'active', 'skill_level' => 3]);
}
foreach ($dept as $i => $d) {
    DB::connection('admin')->table('departments')->where('id', $d)->update(['team_leader_employee_id' => $emp[$i]]);
}

// ---- attendance, leave, HR, pay ----
$leaveType = DB::connection('admin')->table('leave_types')->value('id') ?? $adm('leave_types', ['name' => 'Annual leave', 'is_active' => true]);
$criteria = [];
foreach (['Quality of work' => 40, 'Meeting deadlines' => 35, 'Teamwork and communication' => 25] as $n => $w) {
    foreach ($dept as $d) {
        $criteria[$d][] = $adm('evaluation_criteria', ['department_id' => $d, 'name' => $n, 'weight' => $w, 'is_active' => true]);
    }
}
$run = $adm('payroll_runs', ['period' => now()->subMonth()->format('Y-m'), 'status' => 'draft', 'created_by_name' => 'Audit Mother Admin']);
$room = $adm('staff_chat_rooms', ['name' => 'Video & Motion Production team', 'is_group' => true, 'created_by_employee_id' => $emp[0], 'last_message_at' => now()]);
foreach ($emp as $i => $e) {
    foreach (range(0, 6) as $d) {
        $adm('attendance_records', ['employee_id' => $e, 'work_date' => $day(-$d), 'started_at' => now()->subDays($d)->setTime(4, 5 + $i), 'ended_at' => $d ? now()->subDays($d)->setTime(12, 30) : null, 'start_source' => 'office', 'late_minutes' => $i * 7]);
    }
    $adm('leave_requests', ['employee_id' => $e, 'leave_type_id' => $leaveType, 'from_date' => $day(5 + $i), 'to_date' => $day(7 + $i), 'days' => 3, 'reason' => $lorem, 'status' => ['pending', 'approved', 'rejected', 'cancelled'][$i % 4]]);
    $adm('salaries', ['employee_id' => $e, 'gross' => 1234567.5 / ($i + 1), 'effective_from' => $day(-300), 'pay_method' => 'bank']);
    $adm('payslips', ['payroll_run_id' => $run, 'employee_id' => $e, 'gross' => 1234567.5, 'days_in_month' => 30, 'days_employed' => 30, 'net' => 1204567.5, 'pay_method' => 'bank', 'lines' => []]);
    $ev = $adm('evaluations', ['employee_id' => $e, 'period' => now()->subMonth()->format('Y-m'), 'evaluator_name' => $people[0], 'status' => ['published', 'submitted', 'draft'][$i % 3], 'total_score' => 82.5, 'comment' => $lorem, 'published_at' => now()]);
    foreach ($criteria[$dept[$i % 4]] as $c) {
        $adm('evaluation_scores', ['evaluation_id' => $ev, 'criterion_id' => $c, 'criterion_name' => 'Quality of work', 'weight' => 33, 'score' => 80]);
    }
    $adm('staff_chat_members', ['staff_chat_room_id' => $room, 'employee_id' => $e]);
    $adm('staff_chat_messages', ['staff_chat_room_id' => $room, 'employee_id' => $e, 'sender_name' => $people[$i], 'body' => $i % 2 ? 'Done, thank you.' : $lorem.' https://example.test/a/very/long/link/without/any/spaces/that/has/to/wrap/somewhere/2026/12/27']);
    $adm('employee_documents', ['employee_id' => $e, 'title' => 'Employment contract (signed)', 'file_path' => 'x/none.pdf', 'original_name' => 'Employment_contract_signed_final_version_v2_2026.pdf', 'size' => 2048000, 'uploaded_by_name' => 'HR']);
    $adm('staff_notices', ['admin_id' => DB::connection('admin')->table('employees')->where('id', $e)->value('admin_id'), 'title' => 'A task was given to you: Final colour grade', 'body' => $lorem, 'url' => '/staff/tasks']);
}
$adm('disciplinary_records', ['employee_id' => $emp[3], 'kind' => 'warning', 'subject' => 'Repeated late starts', 'details' => $lorem, 'issued_on' => $day(-9), 'issued_by_name' => 'HR']);
foreach (['Victory Day' => 3, 'International Mother Language Day' => 50] as $n => $d) {
    $adm('company_holidays', ['holiday_on' => $day($d), 'name' => $n]);
}
$adm('policies', ['title' => 'Working from home policy', 'body' => $lorem.' '.$lorem, 'is_active' => true]);
$adm('announcements', ['title' => 'Office closed on Victory Day', 'body' => $lorem, 'audience' => 'all', 'track_reads' => true, 'sender_name' => 'Audit Mother Admin', 'recipient_count' => 8]);

// ---- clients and sales ----
$companies = [];
foreach (['Bengal International Trading & Logistics Corporation Limited', 'Kite', 'Müller-Lüdenscheidt Handelsgesellschaft'] as $i => $n) {
    $companies[] = $put('companies', ['name' => $n, 'type' => $i === 1 ? 'individual' : 'company', 'status' => $i === 2 ? 'suspended' : 'active', 'industry' => 'Real estate', 'phone' => '+880 1711-111111', 'address' => 'House 12, Road 34, Block C, Banani, Dhaka 1213']);
}
$client = User::factory()->create(['name' => 'Anika Tabassum Chowdhury', 'email' => 'audit-client@example.test', 'password' => $hash, 'email_verified_at' => now(), 'company_id' => $companies[0]]);
$users = [$client];
foreach (range(1, 6) as $i) {
    $users[] = User::factory()->create(['company_id' => $companies[$i % 3], 'phone_number' => '+1 (555) 010-000'.$i]);
}
$cats = DB::table('categories')->get();
$cat = $cats[0];
$sub = DB::table('portfolio_sub_categories')->first();
$services = [];
foreach (['Wedding & event film editing (long form)', 'Logo and brand identity', 'Landing page'] as $i => $n) {
    $s = $put('services', ['category_id' => $cats[$i]->id, 'name' => $n, 'slug' => Str::slug($n), 'description' => $lorem, 'is_active' => true, 'price_from' => 15000, 'price_to' => 1250000, 'days_from' => 3, 'days_to' => 21]);
    $fields = [];
    foreach ([['title', 'What is the project called?', 'text'], ['minutes', 'How many minutes should it be?', 'number'], ['due', 'When do you need it?', 'date']] as $p => [$k, $l, $t]) {
        $fields[] = $f = ['key' => $k, 'label' => $l, 'type' => $t, 'required' => $p === 0, 'help_text' => 'A short answer is enough.', 'options' => [], 'config' => [], 'show_if_field' => null, 'show_if_equals' => null, 'position' => $p];
        $put('service_fields', $f + ['service_id' => $s]);
    }
    $services[] = [$s, $put('service_form_versions', ['service_id' => $s, 'version' => 1, 'schema' => ['fields' => $fields]])];
}
$answers = ['title' => 'Grand opening film for the new Chattogram showroom', 'minutes' => 12, 'due' => $day(20)];
$status = DB::table('project_statuses')->pluck('id')->all() ?: [$put('project_statuses', ['name' => 'New', 'sort_order' => 1]), $put('project_statuses', ['name' => 'In progress', 'sort_order' => 2]), $put('project_statuses', ['name' => 'Completed', 'is_finished' => true, 'sort_order' => 3])];
$terms = [['label' => 'Before work starts', 'percent' => 50], ['label' => 'On final delivery', 'percent' => 50]];
$projectIds = [];
foreach (range(0, 5) as $i) {
    [$svc, $ver] = $services[$i % 3];
    $co = $companies[$i < 4 ? 0 : 1];
    $n = 1001 + $i;
    $put('order_drafts', ['company_id' => $co, 'service_id' => $svc, 'service_form_version_id' => $ver, 'answers' => $answers, 'last_saved_at' => now(), 'expires_at' => now()->addDays(20)]);
    $rq = $put('order_requests', ['reference' => "REQ-2026-{$n}", 'company_id' => $co, 'service_id' => $svc, 'service_form_version_id' => $ver, 'answers' => $answers, 'submitted_by_user_id' => $client->id, 'submitted_at' => now()->subDays($i), 'counselor_name' => $i % 2 ? $people[2] : null]);
    $q = $put('quotations', ['reference' => "QUO-2026-{$n}", 'company_id' => $co, 'order_request_id' => $rq, 'current_version' => 1, 'status' => ['draft', 'sent', 'approved', 'declined', 'sent', 'approved'][$i], 'created_by_name' => $people[1]]);
    $qv = $put('quotation_versions', ['quotation_id' => $q, 'version' => 1, 'currency' => 'BDT', 'vat_rate' => 15, 'prices_include_vat' => false, 'discount_percent' => 5, 'lines' => [['description' => 'Editing, colour grade and sound mix for the full event film', 'quantity' => 2, 'unit_price' => '617283.95'], ['description' => 'Subtitles', 'quantity' => 1, 'unit_price' => '15000.00']], 'subtotal' => 1249567.9, 'discount_amount' => 62478.4, 'vat_amount' => 178063.4, 'total' => 1365152.9, 'payment_terms' => $terms, 'terms' => $lorem, 'estimated_delivery_days' => 21, 'valid_days' => 14, 'valid_until' => $day(10), 'sent_at' => now()]);
    $so = $put('service_orders', ['reference' => "SO-2026-{$n}", 'company_id' => $co, 'quotation_id' => $q, 'quotation_version_id' => $qv, 'order_request_id' => $rq, 'currency' => 'BDT', 'total' => 1365152.9, 'payment_terms' => $terms, 'status' => 'active']);
    $inv = $put('invoices', ['reference' => "INV-2026-{$n}", 'company_id' => $co, 'service_order_id' => $so, 'position' => 1, 'label' => 'Before work starts', 'currency' => 'BDT', 'percent' => 50, 'amount' => 682576.45, 'vat_amount' => 89031.7, 'paid_amount' => $i % 3 === 2 ? 682576.45 : 0, 'status' => ['draft', 'unpaid', 'paid', 'partial', 'unpaid', 'paid'][$i], 'due_on' => $day($i * 4 - 8), 'issued_at' => $i ? now() : null]);
    $put('invoice_payments', ['receipt_reference' => "RCT-2026-{$n}", 'invoice_id' => $inv, 'company_id' => $co, 'method' => 'bank_transfer', 'amount' => 100000, 'received_on' => $day(-2), 'recorded_by_name' => $people[3]]);
    $p = $projectIds[] = $put('projects', ['reference' => "PRJ-2026-{$n}", 'company_id' => $co, 'service_order_id' => $so, 'name' => $i % 2 ? 'Rebrand' : 'Grand opening film for the new Chattogram showroom and warehouse', 'status_id' => $status[$i % count($status)], 'pm_employee_id' => $emp[1], 'due_on' => $day($i * 6 - 6), 'original_due_on' => $day($i * 6 - 10), 'budget' => 450000]);
    foreach ([0, 1] as $k) {
        $sp = $put('sub_projects', ['project_id' => $p, 'name' => $k ? 'Titles and graphics' : 'Edit and colour', 'department_id' => $dept[$k], 'approval' => $k && $i % 2 ? 'pending' : 'approved']);
        foreach (['Rough cut', 'Final colour grade and delivery masters in every requested format', 'Sound mix'] as $t => $title) {
            $task = $put('project_tasks', ['sub_project_id' => $sp, 'title' => $title, 'description' => $lorem, 'status_id' => $status[$t % count($status)], 'estimated_hours' => 6.5, 'due_on' => $day($t * 3 - 2), 'priority' => ['critical', 'high', 'medium'][$t]]);
            $put('project_task_assignees', ['project_task_id' => $task, 'employee_id' => $emp[$t]]);
        }
    }
    $put('project_milestones', ['project_id' => $p, 'name' => 'First cut approved by the client', 'due_on' => $day(4), 'original_due_on' => $day(2), 'owner_employee_id' => $emp[1], 'client_facing' => true]);
    $dl = $put('deliverables', ['project_id' => $p, 'name' => 'Final film (master)', 'included_revisions' => 2]);
    $put('deliverable_versions', ['deliverable_id' => $dl, 'version' => 1, 'file_path' => 'x/none.mp4', 'original_name' => 'Grand_opening_film_master_v1_ProRes_422_HQ_3840x2160.mp4', 'size' => 1048576000, 'uploaded_by_name' => $people[1], 'review' => 'approved', 'released_at' => now()]);
    $put('project_room_members', ['project_id' => $p, 'employee_id' => $emp[0]]);
    $put('project_room_members', ['project_id' => $p, 'user_id' => $client->id]);
    $put('project_messages', ['project_id' => $p, 'from_client' => true, 'sender_name' => $client->name, 'body' => $lorem]);
    $put('project_messages', ['project_id' => $p, 'from_client' => false, 'sender_name' => $people[1], 'body' => 'Thank you, we will send the new cut tomorrow.']);
    $put('meetings', ['title' => 'Kick-off call', 'agenda' => $lorem, 'starts_at' => now()->addDays($i + 1), 'duration_minutes' => 45, 'link' => 'https://meet.example.test/abc-defg-hij', 'organizer_employee_id' => $emp[0], 'organizer_name' => $people[0], 'project_id' => $p, 'status' => 'scheduled']);
    $m = DB::table('meetings')->orderByDesc('id')->value('id');
    $put('meeting_attendees', ['meeting_id' => $m, 'employee_id' => $emp[1]]);
    $put('meeting_attendees', ['meeting_id' => $m, 'user_id' => $client->id]);
    $put('retainers', ['service_order_id' => $so, 'company_id' => $co, 'label' => 'Monthly social media package', 'amount' => 85000, 'starts_on' => $day(-30), 'is_active' => true]);
}
$tpl = $put('project_templates', ['name' => 'Event film, standard three week plan', 'department_id' => $dept[0], 'service_id' => $services[0][0], 'is_active' => true, 'default_budget' => 250000]);
foreach (['Import and sync', 'Rough cut', 'Colour grade'] as $i => $t) {
    $put('project_template_tasks', ['project_template_id' => $tpl, 'position' => $i + 1, 'title' => $t, 'estimated_hours' => 5, 'due_offset_days' => $i * 3 + 1]);
}

// ---- money ----
$ec = DB::table('expense_categories')->value('id') ?? $put('expense_categories', ['name' => 'Travel', 'is_active' => true]);
$vendor = $put('vendors', ['name' => 'Dhaka Studio Equipment Rental & Services', 'contact' => 'rental@example.test', 'is_active' => true]);
foreach (range(0, 7) as $i) {
    $put('expenses', ['reference' => 'EXP-2026-'.(1001 + $i), 'employee_id' => $emp[$i], 'employee_name' => $people[$i], 'expense_category_id' => $ec, 'amount' => 123456.78, 'spent_on' => $day(-$i), 'description' => $lorem, 'status' => ['pending', 'approved', 'rejected', 'reimbursed'][$i % 4]]);
    $put('vendor_bills', ['vendor_id' => $vendor, 'bill_number' => "B-{$i}", 'description' => 'Camera and lighting rental', 'amount' => 98765.4, 'issued_on' => $day(-20), 'due_on' => $day($i), 'status' => 'unpaid']);
    $put('petty_cash_entries', ['kind' => $i % 3 ? 'spend' : 'topup', 'amount' => 2500, 'entry_on' => $day(-$i), 'description' => 'Office supplies', 'recorded_by_name' => $people[3]]);
}
$account = fn (string $code, string $name, string $type) => DB::table('ledger_accounts')->where('code', $code)->value('id') ?? $put('ledger_accounts', ['code' => $code, 'name' => $name, 'type' => $type]);
$accounts = [$account('1010', 'Bank', 'asset'), $account('4000', 'Service income', 'income')];
foreach (range(1, 8) as $i) {
    $je = $put('journal_entries', ['reference' => "JE-{$i}", 'entry_on' => $day(-$i), 'description' => 'Payment received from Bengal International Trading & Logistics Corporation Limited', 'source_key' => "audit:{$i}", 'created_by_name' => 'System']);
    $put('journal_lines', ['journal_entry_id' => $je, 'ledger_account_id' => $accounts[0], 'debit' => 682576.45]);
    $put('journal_lines', ['journal_entry_id' => $je, 'ledger_account_id' => $accounts[1], 'credit' => 682576.45]);
}
foreach (range(1, 12) as $i) {
    $tran = 'OSL'.strtoupper(Str::random(14));
    $common = ['name' => $users[$i % 7]->name, 'email' => $users[$i % 7]->email, 'phone' => '+8801700000000', 'amount' => 62467.5 * $i, 'currency' => $i % 4 ? 'BDT' : 'USD', 'status' => ['Pending', 'Complete', 'Failed', 'Processing'][$i % 4], 'category' => $cat->slug, 'transaction_id' => $tran, 'address' => 'House 12, Road 34, Banani, Dhaka'];
    $put('orders', $common);
    $put('transactions', $common + ['invoice_number' => "WEB-{$i}", 'card_type' => 'VISA-Dutch Bangla', 'tran_date' => now()->toDateTimeString()]);
    $put('tasks', ['client_name' => $common['name'], 'user_id' => $users[$i % 7]->id, 'category' => $cat->slug, 'sub_category_id' => $sub->id, 'task_name' => $i % 3 ? 'Reel edit' : 'Real estate walkthrough with aerial shots and voice-over', 'date' => $day($i), 'state' => ['pending', 'in progress', 'delivered'][$i % 3], 'transaction_id' => $tran, 'notes' => $lorem]);
}

// ---- conversations, website content ----
foreach ($users as $i => $u) {
    $cv = $put('conversations', ['user_id' => $u->id, 'last_message' => 'Can you send the new cut?', 'last_message_at' => now()->subHours($i)]);
    foreach (range(1, 6) as $m) {
        $put('messages', ['conversation_id' => $cv, 'sender_type' => $m % 2 ? 'user' : 'admin', 'sender_id' => $m % 2 ? $u->id : $mother->id, 'message' => $m % 3 ? 'Can you send the new cut?' : $lorem]);
    }
    if ($i === 0) {
        $of = $put('offers', ['conversation_id' => $cv, 'sub_category_id' => $sub->id, 'payment_type' => 'milestone', 'description' => $lorem, 'price' => 62467, 'status' => 'pending', 'offer_token' => 'audit-offer-token', 'expires_at' => now()->addDays(30), 'category_slug' => $cat->slug, 'delivery_days' => 12, 'revisions' => 2]);
        foreach (['First cut', 'Final delivery'] as $o => $n) {
            $put('offer_milestones', ['offer_id' => $of, 'name' => $n, 'description' => $lorem, 'delivery_days' => 6, 'price' => 31233.5, 'sort_order' => $o]);
        }
        $put('messages', ['conversation_id' => $cv, 'sender_type' => 'admin', 'sender_id' => $mother->id, 'message' => null, 'offer_id' => $of]);
    }
    $cs = $put('chat_sessions', ['session_id' => (string) Str::uuid(), 'title' => 'How much does a wedding film cost?']);
    $put('chat_messages', ['chat_session_id' => $cs, 'sender' => 'user', 'content' => 'How much does a wedding film cost?']);
    $put('chat_messages', ['chat_session_id' => $cs, 'sender' => 'bot', 'content' => $lorem]);
    $put('subscriptions', ['email' => "a.rather.long.subscriber.address.{$i}@example.test"]);
    $put('testimonials', ['name' => $u->name, 'company' => 'Bengal International Trading & Logistics', 'role' => 'Head of Marketing', 'description' => Str::limit($lorem, 150, ''), 'is_active' => true]);
}
Contact::factory()->count(8)->create();
Faq::factory()->count(8)->create();
Blog::factory()->count(6)->create();
Brand::factory()->count(6)->create();
JobListing::factory()->count(4)->create();
JobApplication::factory()->count(6)->create();
Portfolio::factory()->count(12)->create(['category' => $cat->slug, 'sub_category_id' => $sub->id]);
$put('client_reviews', ['task_id' => 1, 'user_id' => $client->id, 'sub_category_id' => $sub->id, 'category_slug' => $cat->slug, 'username' => $client->name, 'rating' => 5, 'comment' => $lorem]);
$put('data_deletion_requests', ['user_id' => $users[2]->id, 'reason' => $lorem]);
$put('ai_knowledge', ['title' => 'Delivery times', 'body' => $lorem, 'approved_at' => now()]);
$put('automation_rules', ['name' => 'Tell finance about overdue invoices', 'trigger' => 'invoice_overdue', 'threshold' => 3, 'notify' => 'super_admins', 'status' => 'active']);
$put('agency_credentials', ['title' => 'Trusted by 200+ companies', 'body' => $lorem, 'is_active' => true]);

foreach (range(1, 14) as $i) {
    try {
        Lead::factory()->create();
    } catch (Throwable $e) {
        echo 'lead: '.Str::limit($e->getMessage(), 200)."\n";
        break;
    }
}
echo "Seeded.\n";
