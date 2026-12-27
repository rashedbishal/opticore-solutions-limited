<?php

/*
 * Adds plenty of invented data on top of seed.php, for looking at the app by hand:
 * about a year of business, with pictures. Run it once, after seed.php (it is
 * refused on any other database, by the same check).
 */

use App\Leads\Models\Lead;
use App\Models\Admin;
use App\Models\Blog;
use App\Models\Contact;
use App\Models\Expense;
use App\Models\LeaveRequest;
use App\Models\Portfolio;
use App\Models\User;
use App\Support\Approvals\ApprovalEngine;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

if (DB::table('companies')->count() > 10) {
    throw new RuntimeException('The demo data is already there.');
}
require __DIR__.'/seed.php';
mt_srand(20261227);
fake()->seed(20261227);

$pick = fn (array $a) => $a[mt_rand(0, count($a) - 1)];
$admin = DB::connection('admin');

// ---- pictures (soft gradients, so cards and galleries are not empty) ----
$images = [];
$colours = [[24, 40, 92], [122, 58, 237], [6, 182, 212], [245, 132, 31], [16, 120, 96], [190, 50, 90], [40, 44, 60], [230, 190, 120]];
foreach (range(0, 23) as $i) {
    [$w, $h] = [[1200, 800], [900, 1200], [1000, 1000]][$i % 3];
    $im = imagecreatetruecolor($w, $h);
    [$a, $b] = [$colours[$i % 8], $colours[($i * 3 + 2) % 8]];
    for ($y = 0; $y < $h; $y++) {
        $m = $y / $h;
        imageline($im, 0, $y, $w, $y, imagecolorallocate($im, (int) ($a[0] + ($b[0] - $a[0]) * $m), (int) ($a[1] + ($b[1] - $a[1]) * $m), (int) ($a[2] + ($b[2] - $a[2]) * $m)));
    }
    foreach (range(1, 5) as $n) {
        $size = mt_rand((int) ($w / 6), (int) ($w / 2));
        imagefilledellipse($im, mt_rand(0, $w), mt_rand(0, $h), $size, $size, imagecolorallocatealpha($im, ...[...$pick($colours), 95]));
    }
    ob_start();
    imagewebp($im, null, 82);
    Storage::disk('public')->put($images[] = "demo/picture-{$i}.webp", ob_get_clean());
}

// ---- staff ----
$first = ['Arif', 'Nabila', 'Shakil', 'Tasnim', 'Imran', 'Mitu', 'Rezaul', 'Sharmin', 'Fahim', 'Jannatul', 'Omar', 'Rumana', 'Kamrul', 'Lamia', 'Zahid', 'Sabrina', 'Mahmudul', 'Ishrat', 'Habib', 'Nafisa'];
$last = ['Hossain', 'Akter', 'Karim', 'Sultana', 'Uddin', 'Begum', 'Alam', 'Khatun', 'Siddique', 'Chowdhury', 'Mia', 'Ferdous'];
$name = fn () => $pick($first).' '.$pick($last);
$titles = $admin->table('designations')->pluck('id')->all();
$leaveTypes = $admin->table('leave_types')->pluck('id')->all();
foreach (range(8, 31) as $i) {
    $person = Admin::factory()->create(['name' => $people[$i] = $name(), 'email' => "staff{$i}@example.test", 'password' => $hash, 'is_super_admin' => false, 'full_access' => false, 'password_changed_at' => now()]);
    $emp[$i] = $adm('employees', ['admin_id' => $person->id, 'employee_code' => 'OSL-'.(1001 + $i), 'full_name' => $people[$i], 'personal_email' => "person{$i}@example.test", 'phone' => '+880 1700-0000'.$i, 'department_id' => $dept[$i % 4], 'designation_id' => $titles[$i % count($titles)], 'employment_type_id' => $type, 'reports_to_employee_id' => $emp[$i % 4], 'joined_on' => $day(-mt_rand(40, 1500)), 'status' => $i > 29 ? 'on_probation' : 'active', 'skill_level' => mt_rand(1, 5)]);
    $adm('salaries', ['employee_id' => $emp[$i], 'gross' => mt_rand(22, 140) * 1000, 'effective_from' => $day(-300), 'pay_method' => $pick(['bank', 'cash'])]);
    $adm('staff_chat_members', ['staff_chat_room_id' => $room, 'employee_id' => $emp[$i]]);
}
$rows = [];
foreach ($emp as $i => $e) {
    foreach (range($i < 8 ? 7 : 0, 60) as $d) {
        $date = now()->subDays($d);
        if ($date->isFriday() || mt_rand(1, 14) === 1) {
            continue;
        }
        $late = max(0, mt_rand(-40, 35));
        $rows[] = ['employee_id' => $e, 'work_date' => $date->toDateString(), 'started_at' => $date->copy()->setTime(4, 0)->addMinutes($late), 'ended_at' => $d ? $date->copy()->setTime(12, mt_rand(0, 59)) : null, 'start_source' => 'office', 'late_minutes' => $late, 'created_at' => $date, 'updated_at' => $date];
    }
}
foreach (array_chunk($rows, 300) as $part) {
    $admin->table('attendance_records')->insert($part);
}
foreach (range(2, 6) as $back) {
    $period = now()->startOfMonth()->subMonths($back)->format('Y-m');
    $paid = $adm('payroll_runs', ['period' => $period, 'status' => 'paid', 'created_by_name' => $people[3], 'paid_at' => now()->startOfMonth()->subMonths($back - 1)->addDays(4)]);
    foreach ($emp as $i => $e) {
        $gross = (float) $admin->table('salaries')->where('employee_id', $e)->value('gross');
        $adm('payslips', ['payroll_run_id' => $paid, 'employee_id' => $e, 'gross' => $gross, 'days_in_month' => 30, 'days_employed' => 30, 'net' => $gross, 'pay_method' => 'bank', 'lines' => []]);
        $score = mt_rand(580, 970) / 10;
        $ev = $adm('evaluations', ['employee_id' => $e, 'period' => $period, 'evaluator_name' => $people[$i % 4], 'status' => 'published', 'total_score' => $score, 'comment' => $pick(['Reliable and quick to help others.', 'Good month; keep an eye on deadlines.', $lorem]), 'published_at' => now()->subMonths($back - 1)]);
        foreach ($criteria[$dept[$i % 4]] as $c) {
            $adm('evaluation_scores', ['evaluation_id' => $ev, 'criterion_id' => $c, 'criterion_name' => 'Quality of work', 'weight' => 33, 'score' => $score]);
        }
    }
}
$engine = app(ApprovalEngine::class);
foreach (range(1, 40) as $i) {
    $k = mt_rand(0, 31);
    $from = mt_rand(-90, 40);
    $days = mt_rand(1, 5);
    $state = $i > 10 ? $pick(['approved', 'approved', 'rejected', 'cancelled']) : 'pending';
    $id = $adm('leave_requests', ['employee_id' => $emp[$k], 'leave_type_id' => $pick($leaveTypes), 'from_date' => $day($from), 'to_date' => $day($from + $days - 1), 'days' => $days, 'reason' => $pick(['Family wedding in Sylhet', 'Fever', 'Personal work', 'Visiting my parents']), 'status' => $state]);
    if ($state === 'pending') {
        $leave = LeaveRequest::query()->find($id);
        $request = $engine->request($leave, 'leave', Admin::query()->find($admin->table('employees')->where('id', $emp[$k])->value('admin_id')), ['super_admin'], "{$people[$k]}: {$days} day(s) of leave");
        $leave->forceFill(['approval_request_id' => $request->id])->save();
    }
}
foreach (range(1, 60) as $i) {
    $k = mt_rand(0, 31);
    $adm('staff_chat_messages', ['staff_chat_room_id' => $room, 'employee_id' => $emp[$k], 'sender_name' => $people[$k], 'body' => $pick(['The render is done.', 'Can someone check the subtitles?', 'On it.', 'The client loved the second version!', 'Meeting moved to 4 pm.', $lorem]), 'created_at' => now()->subMinutes(600 - $i * 9)]);
}
foreach (['Eid holiday schedule', 'New coffee machine', 'Server work on Saturday night', 'Welcome our new editors'] as $i => $t) {
    $adm('announcements', ['title' => $t, 'body' => $lorem, 'audience' => 'all', 'track_reads' => $i % 2 === 0, 'sender_name' => 'Audit Mother Admin', 'recipient_count' => 32, 'created_at' => now()->subDays($i * 6)]);
}

// ---- clients ----
$companyNames = ['Aurora Textiles', 'Padma Foods', 'Meghna Properties', 'Blue Harbour Shipping', 'Shapla Ceramics', 'Northern Light Clinic', 'Rongdhonu Kids', 'Greenleaf Tea Estate', 'Karnaphuli Motors', 'Urban Nest Interiors', 'Sundarban Eco Tours', 'Pixel & Pine', 'Jamuna Learning Centre', 'Saffron Kitchen', 'Deshi Threads', 'Monsoon Records', 'Golden Fibre Exports', 'Teesta Fintech', 'Lalbagh Heritage Hotel', 'Orbit Fitness', 'Kochi Pata Skincare', 'Rupsha Engineering'];
$owners = [];
foreach ($companyNames as $i => $n) {
    $companies[] = $co = $put('companies', ['name' => $n, 'type' => 'company', 'status' => $i % 11 === 10 ? 'suspended' : 'active', 'industry' => $pick(['Real estate', 'Restaurant', 'Education', 'Fashion', 'Healthcare', 'Tourism']), 'phone' => '+880 1711-2222'.str_pad((string) $i, 2, '0', STR_PAD_LEFT), 'address' => 'Road '.($i + 1).', Gulshan, Dhaka 1212', 'created_at' => now()->subDays(mt_rand(5, 360))]);
    $owners[$co] = $users[] = User::factory()->create(['name' => $name(), 'email' => "client{$i}@example.test", 'password' => $hash, 'company_id' => $co, 'created_at' => now()->subDays(mt_rand(5, 360))]);
}

// ---- requests, quotations, orders, invoices, projects ----
$jobs = ['Brand film', 'Product launch reel', 'Annual report design', 'Website redesign', 'Menu and packaging', 'Social media package', 'Showroom walkthrough', 'Explainer animation', 'Logo refresh', 'E-commerce shop', 'Event coverage', 'Campaign landing page'];
$bank = $accounts;
foreach (range(6, 45) as $i) {
    [$svc, $ver] = $services[$i % 3];
    $co = $i % 5 === 0 ? $companies[0] : $companies[3 + $i % count($companyNames)];
    $owner = $owners[$co] ?? $client;
    $n = 1001 + $i;
    $age = (45 - $i) * 8;
    $when = now()->subDays($age);
    $total = mt_rand(18, 900) * 1000;
    $title = $pick($jobs);
    $rq = $put('order_requests', ['reference' => "REQ-2026-{$n}", 'company_id' => $co, 'service_id' => $svc, 'service_form_version_id' => $ver, 'answers' => ['title' => $title] + $answers, 'submitted_by_user_id' => $owner->id, 'submitted_at' => $when, 'counselor_name' => $people[$i % 6], 'created_at' => $when]);
    if ($i > 42) {
        continue; // new requests nobody has priced yet
    }
    $q = $put('quotations', ['reference' => "QUO-2026-{$n}", 'company_id' => $co, 'order_request_id' => $rq, 'current_version' => 1, 'status' => $i > 38 ? 'sent' : 'approved', 'created_by_name' => $people[1], 'created_at' => $when]);
    $qv = $put('quotation_versions', ['quotation_id' => $q, 'version' => 1, 'currency' => 'BDT', 'vat_rate' => 0, 'prices_include_vat' => false, 'discount_percent' => 0, 'lines' => [['description' => $title, 'quantity' => 1, 'unit_price' => (string) $total]], 'subtotal' => $total, 'discount_amount' => 0, 'vat_amount' => 0, 'total' => $total, 'payment_terms' => $terms, 'terms' => $lorem, 'estimated_delivery_days' => 21, 'valid_days' => 14, 'valid_until' => $when->copy()->addDays(14)->toDateString(), 'sent_at' => $when]);
    if ($i > 38) {
        continue;
    }
    $so = $put('service_orders', ['reference' => "SO-2026-{$n}", 'company_id' => $co, 'quotation_id' => $q, 'quotation_version_id' => $qv, 'order_request_id' => $rq, 'currency' => 'BDT', 'total' => $total, 'payment_terms' => $terms, 'status' => 'active', 'created_at' => $when]);
    foreach ($terms as $t => $term) {
        $paid = $age > 60 + $t * 40;
        $due = $when->copy()->addDays(7 + $t * 25);
        $inv = $put('invoices', ['reference' => 'INV-2026-'.($n + $t * 1000), 'company_id' => $co, 'service_order_id' => $so, 'position' => $t + 1, 'label' => $term['label'], 'currency' => 'BDT', 'percent' => 50, 'amount' => $total / 2, 'vat_amount' => 0, 'paid_amount' => $paid ? $total / 2 : 0, 'status' => $paid ? 'paid' : 'unpaid', 'due_on' => $due->toDateString(), 'issued_at' => $when, 'created_at' => $when]);
        if ($paid) {
            $put('invoice_payments', ['receipt_reference' => 'RCT-2026-'.($n + $t * 1000), 'invoice_id' => $inv, 'company_id' => $co, 'method' => 'bank_transfer', 'amount' => $total / 2, 'received_on' => $due->toDateString(), 'recorded_by_name' => $people[3], 'created_at' => $due]);
            $je = $put('journal_entries', ['reference' => "JE-{$n}-{$t}", 'entry_on' => $due->toDateString(), 'description' => "Payment received: {$title}", 'source_key' => "demo:{$n}:{$t}", 'created_by_name' => 'System']);
            $put('journal_lines', ['journal_entry_id' => $je, 'ledger_account_id' => $bank[0], 'debit' => $total / 2]);
            $put('journal_lines', ['journal_entry_id' => $je, 'ledger_account_id' => $bank[1], 'credit' => $total / 2]);
        }
    }
    $done = $age > 90;
    $dueOn = $done ? $when->copy()->addDays(40)->toDateString() : $day(mt_rand(-6, 35));
    $p = $put('projects', ['reference' => "PRJ-2026-{$n}", 'company_id' => $co, 'service_order_id' => $so, 'name' => $title, 'status_id' => $done ? end($status) : $status[$i % max(1, count($status) - 1)], 'pm_employee_id' => $emp[$i % 6], 'due_on' => $dueOn, 'original_due_on' => $dueOn, 'budget' => $total * 0.6, 'created_at' => $when]);
    foreach ([0, 1] as $k) {
        $sp = $put('sub_projects', ['project_id' => $p, 'name' => $k ? 'Delivery' : 'Production', 'department_id' => $dept[($i + $k) % 4], 'approval' => 'approved']);
        foreach (['Plan and brief', 'First version', 'Client changes'] as $t => $task) {
            $tid = $put('project_tasks', ['sub_project_id' => $sp, 'title' => $task, 'description' => $lorem, 'status_id' => $done ? end($status) : $status[($i + $t) % count($status)], 'estimated_hours' => mt_rand(2, 24), 'due_on' => $done ? $dueOn : $day(mt_rand(-8, 30)), 'priority' => $pick(['critical', 'high', 'medium', 'low'])]);
            $put('project_task_assignees', ['project_task_id' => $tid, 'employee_id' => $emp[mt_rand(0, 31)]]);
        }
    }
    $put('project_milestones', ['project_id' => $p, 'name' => 'First version approved', 'due_on' => $dueOn, 'original_due_on' => $dueOn, 'owner_employee_id' => $emp[$i % 6], 'client_facing' => true]);
    $put('project_room_members', ['project_id' => $p, 'employee_id' => $emp[$i % 6]]);
    $put('project_room_members', ['project_id' => $p, 'user_id' => $owner->id]);
    $put('project_messages', ['project_id' => $p, 'from_client' => true, 'sender_name' => $owner->name, 'body' => $pick(['Looks great so far!', 'Could the logo be a little bigger?', $lorem])]);
}

// ---- money ----
$categories = DB::table('expense_categories')->pluck('id')->all();
foreach (range(8, 55) as $i) {
    $k = mt_rand(0, 31);
    $state = $i > 45 ? 'pending' : $pick(['approved', 'reimbursed', 'reimbursed', 'rejected']);
    $id = $put('expenses', ['reference' => 'EXP-2026-'.(1001 + $i), 'employee_id' => $emp[$k], 'employee_name' => $people[$k], 'expense_category_id' => $pick($categories), 'amount' => mt_rand(3, 220) * 100, 'spent_on' => $day(-(56 - $i) * 5), 'description' => $pick(['Taxi to the client', 'Lunch with the client', 'Memory cards', 'Props for the shoot', 'Stock music licence']), 'status' => $state]);
    if ($state === 'pending') {
        $expense = Expense::query()->find($id);
        $request = $engine->request($expense, 'expense', Admin::query()->find($admin->table('employees')->where('id', $emp[$k])->value('admin_id')), ['super_admin'], "{$expense->reference}: {$expense->amount} BDT by {$people[$k]}");
        $expense->forceFill(['approval_request_id' => $request->id])->save();
    }
}
foreach (['Nilkhet Print House', 'CloudHost BD', 'Lens & Light', 'Fresh Lunch Catering'] as $i => $n) {
    $v = $put('vendors', ['name' => $n, 'contact' => "vendor{$i}@example.test", 'is_active' => true]);
    foreach (range(1, 5) as $b) {
        $put('vendor_bills', ['vendor_id' => $v, 'bill_number' => "V{$i}-{$b}", 'description' => 'Monthly bill', 'amount' => mt_rand(20, 600) * 100, 'issued_on' => $day(-$b * 28), 'due_on' => $day(-$b * 28 + 20), 'status' => $b > 1 ? 'paid' : 'unpaid']);
    }
}
$slugs = DB::table('categories')->pluck('slug')->all();
$subs = DB::table('portfolio_sub_categories')->get();
foreach (range(13, 130) as $i) {
    $u = $pick($users);
    $s = $pick($subs->all());
    $when = now()->subDays(mt_rand(0, 360))->subMinutes(mt_rand(0, 1400));
    $common = ['name' => $u->name, 'email' => $u->email, 'phone' => '+8801700000000', 'amount' => mt_rand(20, 900) * 100, 'currency' => 'BDT', 'status' => $pick(['Processing', 'Processing', 'Processing', 'Pending', 'Failed']), 'category' => $s->category_slug, 'subcategory_id' => $s->id, 'transaction_id' => $tran = 'OSL'.strtoupper(Str::random(14)), 'address' => 'Dhaka', 'created_at' => $when, 'updated_at' => $when];
    $put('orders', $common);
    $put('transactions', $common + ['store_amount' => $common['amount'], 'invoice_number' => "WEB-{$i}", 'card_type' => $pick(['VISA-Dutch Bangla', 'BKASH-BKash', 'MASTER-City Bank']), 'tran_date' => $when->toDateTimeString()]);
    if ($common['status'] === 'Processing') {
        $task = $put('tasks', ['client_name' => $u->name, 'user_id' => $u->id, 'category' => $s->category_slug, 'sub_category_id' => $s->id, 'task_name' => $s->name, 'date' => $when->copy()->addDays(14)->toDateString(), 'state' => $when->lt(now()->subDays(30)) ? 'delivered' : $pick(['pending', 'in progress']), 'transaction_id' => $tran, 'notes' => null]);
        if ($i % 4 === 0) {
            $put('client_reviews', ['task_id' => $task, 'user_id' => $u->id, 'sub_category_id' => $s->id, 'category_slug' => $s->category_slug, 'username' => $u->name, 'rating' => $pick([5, 5, 4, 4, 3]), 'comment' => $pick(['Fast, friendly and exactly what we asked for.', 'Very good work, one round of changes was needed.', $lorem])]);
        }
    }
}

// ---- leads ----
$statuses = DB::table('lead_statuses')->orderBy('sort_order')->get();
$currency = DB::table('currencies')->value('id');
$agents = Admin::query()->whereIn('email', ['staff1@example.test', 'staff2@example.test', 'staff4@example.test'])->get();
$agents->each(fn (Admin $a) => $a->forceFill(['lead_role' => 'agent'])->save());
$sources = DB::table('lead_sources')->pluck('id')->all();
foreach (range(1, 110) as $i) {
    $st = $pick($statuses->all());
    $a = $pick($agents->all());
    $when = now()->subDays(mt_rand(0, 180))->subMinutes(mt_rand(0, 1400));
    $lead = Lead::factory()->create(['name' => $who = $name(), 'email' => "lead{$i}@example.test", 'source_id' => $pick($sources), 'status_id' => $st->id, 'priority' => $pick(['low', 'medium', 'high', 'urgent']), 'company' => $pick($companyNames), 'service_interest' => $pick($jobs), 'message' => $i % 3 ? 'Hello, how much would this cost and how soon can you start?' : $lorem, 'estimated_budget' => mt_rand(10, 400) * 1000, 'estimated_budget_currency_id' => $currency, 'win_probability' => mt_rand(1, 9) * 10, 'next_follow_up_at' => $day(mt_rand(-5, 14))]);
    DB::table('leads')->where('id', $lead->id)->update(['assigned_to' => $i % 6 ? $a->id : null, 'created_at' => $when, 'closed_at' => $st->is_closed ? $when->copy()->addDays(9) : null]);
    $put('lead_notes', ['lead_id' => $lead->id, 'admin_id' => $a->id, 'admin_name' => $a->name, 'note' => $pick(['Called, will decide next week.', 'Wants examples of earlier work.', 'Sent the price list.'])]);
    if ($i % 2) {
        $put('lead_tasks', ['lead_id' => $lead->id, 'title' => $pick(['Call back', 'Send portfolio', 'Prepare a quotation']), 'due_date' => $day(mt_rand(-4, 12)), 'priority' => 'medium', 'status' => $pick(['pending', 'pending', 'completed']), 'assigned_to' => $a->id, 'created_by' => $mother->id]);
    }
    if ($i % 3 === 0) {
        $state = $pick(['open', 'open', 'won', 'lost']);
        $put('deals', ['lead_id' => $lead->id, 'name' => $pick($jobs), 'value' => mt_rand(20, 700) * 1000, 'currency_id' => $currency, 'probability' => mt_rand(1, 9) * 10, 'status' => $state, 'expected_close_date' => $day(mt_rand(-10, 45)), 'actual_close_date' => $state === 'open' ? null : $day(-mt_rand(1, 60)), 'owner_id' => $a->id, 'owner_name' => $a->name]);
    }
}

// ---- website content ----
foreach (range(0, 47) as $i) {
    $s = $subs[$i % $subs->count()];
    Portfolio::factory()->create(['title' => $pick($jobs).' for '.$pick($companyNames), 'category' => $s->category_slug, 'sub_category_id' => $s->id, 'media_path' => $images[$i % 24], 'media_type' => 'image', 'alt' => 'Sample work', 'client_name' => $pick($companyNames), 'show_client_name' => true]);
}
DB::table('portfolios')->where('media_path', 'like', 'portfolios/test-%')->orderBy('id')->pluck('id')->each(fn ($id, $i) => DB::table('portfolios')->where('id', $id)->update(['media_path' => $images[$i % 24]]));
foreach (['How long should a brand film be?', 'Five signs your logo needs a refresh', 'What a website redesign really costs', 'Choosing music for your event film', 'A short guide to colour grading', 'Why your landing page is slow', 'Preparing for your first photo shoot', 'Social media formats for 2027', 'From brief to final cut in three weeks', 'What to send your designer'] as $i => $t) {
    Blog::factory()->create(['title' => $t, 'slug' => Str::slug($t), 'image' => '/storage/'.$images[$i * 3 % 24], 'image_alt' => 'Sample picture', 'excerpt' => 'A practical answer from our production team, with examples from recent work.', 'content' => '<p>'.implode('</p><h2>What to keep in mind</h2><p>', array_fill(0, 4, $lorem)).'</p>', 'created_at' => now()->subDays($i * 11)]);
}
DB::table('blogs')->whereNull('image')->orderBy('id')->pluck('id')->each(fn ($id, $i) => DB::table('blogs')->where('id', $id)->update(['image' => '/storage/'.$images[$i + 5]]));
foreach (array_slice($companyNames, 0, 10) as $i => $n) {
    $put('testimonials', ['name' => $name(), 'company' => $n, 'role' => $pick(['Owner', 'Marketing manager', 'Head of Sales']), 'rating' => $pick([4, 5, 5]), 'comment' => $pick(['They understood our brand from the first call.', 'On time and easy to work with.', $lorem]), 'is_active' => true, 'sort_order' => $i]);
}
foreach (range(1, 25) as $i) {
    Contact::factory()->create(['name' => $name(), 'email' => "visitor{$i}@example.test", 'created_at' => now()->subDays($i * 3)]);
    $put('subscriptions', ['email' => "subscriber{$i}@example.test", 'created_at' => now()->subDays($i * 9)]);
}
foreach (array_slice($users, 7, 18) as $i => $u) {
    $cv = $put('conversations', ['user_id' => $u->id, 'last_message' => 'Thank you, talk soon!', 'last_message_at' => now()->subHours($i * 5 + 8)]);
    foreach (['Hello, I have a question about my order.', 'Of course, how can we help?', 'Can the delivery be two days earlier?', $lorem, 'Thank you, talk soon!'] as $m => $text) {
        $put('messages', ['conversation_id' => $cv, 'sender_type' => $m % 2 ? 'admin' : 'user', 'sender_id' => $m % 2 ? $mother->id : $u->id, 'message' => $text, 'created_at' => now()->subHours($i * 5 + 8)->subMinutes(30 - $m * 5)]);
    }
}

// ---- lunch ----
$meal = fn (string $t, array $g) => $put($t, $g, 'meal');
$staffIds = $admin->table('employees')->pluck('admin_id')->all();
foreach (range(-20, 2) as $d) {
    if (now()->addDays($d)->isFriday()) {
        continue;
    }
    $meal('meal_items', ['date' => $day($d), 'item_name' => $pick(['Chicken biryani', 'Rice, dal and beef curry', 'Khichuri with egg', 'Fish curry and vegetables', 'Chicken roast and polao']), 'set_by_admin_id' => $mother->id]);
    foreach ($staffIds as $sid) {
        $meal('meal_selections', ['date' => $day($d), 'admin_id' => $sid, 'status' => $d > 0 ? $pick(['pending', 'accepted']) : $pick(['accepted', 'accepted', 'accepted', 'declined'])]);
    }
}
echo "Demo data added.\n";
