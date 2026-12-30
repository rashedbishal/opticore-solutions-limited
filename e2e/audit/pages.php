<?php

/* Prints every screen of the app as JSON, by the kind of user who opens it, with real ids from the audit database. */

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

$first = fn (string $t, string $c = 'pgsql', string $col = 'id', array $where = []) => DB::connection($c)->table($t)->where($where)->orderBy('id')->value($col);
$company = DB::table('users')->where('email', 'audit-client@example.test')->value('company_id');
$employee = $first('employees', 'admin');
$own = fn (string $t) => $first($t, 'pgsql', 'id', ['company_id' => $company]);
$cat = $first('categories', 'pgsql', 'slug');
$sub = $first('portfolio_sub_categories', 'pgsql', 'slug', ['category_slug' => $cat]);

$ids = [
    'blog' => $first('blogs'), 'category' => $first('categories'), 'chat' => $first('chat_sessions'), 'user' => null,
    'employee' => $employee, 'faq' => $first('faqs'), 'invoice' => $own('invoices'), 'job_listing' => $first('job_listings'),
    'lead' => $first('leads'), 'source' => $first('lead_sources'), 'order_request' => $own('order_requests'), 'orderRequest' => $own('order_requests'),
    'quotation' => $own('quotations'), 'run' => $first('payroll_runs', 'admin'), 'portfolio' => $first('portfolios'), 'project' => $own('projects'),
    'template' => $first('project_templates'), 'section' => 'operations-control', 'service' => $first('services'), 'sub_category' => $first('portfolio_sub_categories', 'pgsql', 'slug'),
    'task' => $first('tasks'), 'testimonial' => $first('testimonials'), 'draft' => $own('order_drafts'), 'token' => 'audit-offer-token',
    'slug' => $cat, 'subcategory' => $sub, 'room' => '', 'member' => DB::connection('admin')->table('employees')->where('id', '!=', $employee)->where('department_id', DB::connection('admin')->table('employees')->where('id', $employee)->value('department_id'))->value('id'),
    'meeting' => $first('meetings'), 'type' => 'invoice', 'id' => $own('invoices'), 'conversation' => null, 'demo' => null,
];
$skip = '#(^|/)(download|export|pdf|receipt|certificate|bank-list|backup|sample|chart|resume|open|statement|licence|file|files/\{message\}|exchange-rate|config|active|user-search|list|messages|current-orders|pending-payments|ringtone|preview|verify|callback|redirect|check|confirm-subscribe|confirm-unsubscribe|unlock|image)(/|$)|^(admin/api|api|_|telescope|horizon|pulse|health|sanctum|storage|\.well-known|broadcasting|design-lab|up$|sitemap|gpay|shared|user-chat|chat/|tasks/|message-from-md|subscription/)#';
$out = ['public' => [], 'client' => [], 'staff' => [], 'admin' => []];

foreach (Route::getRoutes() as $route) {
    $uri = $route->uri();
    if (! in_array('GET', $route->methods(), true) || preg_match($skip, $uri) || str_contains($uri, 'weading') || in_array($uri, ['{slug}', 'verify-email', 'verify-email/{id}/{hash}', 'checkout', 'staff/password-expired', 'two-factor/challenge', 'screen/locked', 'screen/reason', 'screen/confirm-password', 'staff/profile/{kind}', 'admin/faqs/{faq}', 'admin/job-listings/{job_listing}', 'admin/leads/attachments/{attachment}', 'admin/leads/sent-files/{message}', 'admin/storage-cleanup/bin/{item}'], true)) {
        continue;
    }
    // Addresses of removed pages only redirect.
    if (preg_match('#^(old-web|hire-us|portfolio)#', $uri)) {
        continue;
    }
    if (! str_contains($uri, '/') && $route->getName() === null) {
        continue;
    }
    $map = $ids;
    $map['user'] = str_starts_with($uri, 'admin/users') ? DB::connection('admin')->table('admins')->max('id') : DB::table('users')->where('email', 'audit-client@example.test')->value('id');
    if (str_starts_with($uri, 'blog/')) {
        $map['slug'] = $first('blogs', 'pgsql', 'slug');
    }
    if (str_contains($uri, 'imports/{import}')) {
        continue;
    }
    if (str_contains($uri, 'quotations/{quotation}') && str_starts_with($uri, 'admin/')) {
        $map['order_request'] = DB::table('quotations')->where('id', $map['quotation'])->value('order_request_id');
    }
    $missing = false;
    $path = preg_replace_callback('/\{(\w+)\??\}/', function ($m) use ($map, &$missing) {
        $missing = $missing || ! isset($map[$m[1]]);

        return $map[$m[1]] ?? '';
    }, $uri);
    if ($missing) {
        fwrite(STDERR, "no id for {$uri}\n");

        continue;
    }
    $guest = in_array($uri, ['login', 'register', 'forgot-password', 'reset-password/{token}', 'admin/login', 'staff/login', 'staff/forgot-password', 'staff/reset-password/{token}', '/'], true) || preg_match('#^(about-us|career|contact|faq|blogs|blog/|privacy-policy|terms-conditions)#', $uri);
    $area = match (true) {
        $guest => 'public',
        (bool) preg_match('#^(admin|screen|two-factor)(/|$)#', $uri) => 'admin',
        (bool) preg_match('#^staff(/|$)#', $uri) => 'staff',
        default => 'client',
    };
    $path = '/'.trim($path, '/');
    if (substr_count($uri, '/') && $area === 'client' && $route->getName() === null) {
        continue;
    }
    $out[$area][] = $path;
}
foreach (['people-structure', 'production', 'governance', 'communication', 'website', 'intelligence', 'overview'] as $s) {
    $out['admin'][] = "/admin/sections/{$s}";
}
$out['public'][] = '/none/such/page/here';
echo 'JSON'.json_encode(array_map(fn ($a) => array_values(array_unique($a)), $out));
