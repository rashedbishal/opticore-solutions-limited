<?php

use App\Models\Admin;
use App\Models\Employee;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Routing\Route;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Spatie\LaravelPdf\Facades\Pdf;

/*
 * Every operation of People & structure (the CMS section and the employee's side of it in the staff portal), one by
 * one: who is refused, and that no input makes it fail with a server error. A new route is picked up by itself.
 */

beforeEach(function () {
    Carbon::setTestNow(Carbon::parse('2026-12-14 10:00'));
    Mail::fake();
    Bus::fake();
    Pdf::fake();
    Storage::fake('local');
    $this->withoutMiddleware(ThrottleRequests::class);
});

afterEach(fn () => Carbon::setTestNow());

/** @return array<int, Route> */
function peopleRoutes(string $side): array
{
    $pattern = $side === 'admin'
        ? '/^admin\.(employees|attendance|evaluations|payroll|job-listings|job-applications|meal-management)\./'
        : '/^staff\.(attendance|leave|payslips|evaluations|documents|policies|records|profile)(\.|$)/';

    return array_values(array_filter(iterator_to_array(app('router')->getRoutes()), fn (Route $r): bool => preg_match($pattern, (string) $r->getName()) === 1));
}

/**
 * One record of every kind a route can name, all belonging to the returned owner.
 *
 * @return array{owner: Admin, ids: array<string, int|string>, holidayMeal: int|string, itemOffboarding: int|string, templateOffboarding: int|string}
 */
function peopleRecords(): array
{
    Storage::disk('local')->put('people/file.pdf', 'x');
    [$owner, $e] = staffMember(employee: ['joined_on' => '2025-01-01']);
    [, $other] = staffMember(employee: ['joined_on' => '2025-01-01']);
    $of = ['employee_id' => $e->id];

    $type = insertRow('leave_types', ['name' => 'Annual', 'is_active' => true]);
    $holiday = insertRow('company_holidays', ['holiday_on' => '2026-12-30', 'name' => 'Day', 'is_optional' => true]);
    $run = insertRow('payroll_runs', ['period' => '2026-11', 'status' => 'draft']);
    $evaluation = insertRow('evaluations', $of + ['period' => '2026-11', 'status' => 'published', 'published_at' => now()]);
    $document = insertRow('employee_documents', $of + ['title' => 'Contract', 'file_path' => 'people/file.pdf', 'original_name' => 'c.pdf', 'created_at' => now()]);
    $offboarding = insertRow('offboardings', $of + ['type' => 'resignation', 'status' => 'open', 'notice_given_on' => '2026-12-01', 'last_working_day' => '2026-12-31']);
    $template = insertRow('document_templates', ['title' => 'Letter', 'body' => 'Hello {{name}}']);

    return [
        'owner' => $owner,
        'ids' => [
            'employee' => $e->id,
            'member' => $other->id,
            'type' => $type,
            'holiday' => $holiday,
            'run' => $run,
            'evaluation' => $evaluation,
            'document' => $document,
            'offboarding' => $offboarding,
            'template' => $template,
            'year' => 2026,
            'kind' => 'photo',
            'attendanceRequest' => insertRow('attendance_requests', $of + ['kind' => 'field', 'work_date' => '2026-12-10', 'reason' => 'x', 'status' => 'pending']),
            'participant' => insertRow('evaluation_participants', $of + ['period' => '2026-10', 'marker_employee_id' => $other->id, 'weight' => 10]),
            'payslip' => insertRow('payslips', $of + ['payroll_run_id' => $run, 'gross' => 1000, 'net' => 1000, 'lines' => '[]', 'pay_method' => 'bank']),
            'record' => insertRow('disciplinary_records', $of + ['kind' => 'warning', 'subject' => 's', 'details' => 'd', 'issued_on' => '2026-12-01']),
            'policy' => insertRow('policies', ['title' => 'P', 'body' => 'b', 'is_active' => true]),
            'leave' => insertRow('leave_requests', $of + ['leave_type_id' => $type, 'from_date' => '2026-12-21', 'to_date' => '2026-12-21', 'days' => '1', 'status' => 'pending']),
            'item' => insertRow('pay_items', $of + ['name' => 'n', 'kind' => 'allowance', 'amount' => '1', 'is_active' => true]),
            'advance' => insertRow('salary_advances', $of + ['amount' => '100', 'remaining' => '100', 'installment' => '10', 'status' => 'active']),
            'criterion' => insertRow('evaluation_criteria', ['name' => 'Quality', 'weight' => 100, 'is_active' => true, 'source' => 'manual']),
            'appeal' => insertRow('evaluation_appeals', ['evaluation_id' => $evaluation, 'reason' => 'r', 'status' => 'open']),
            'season' => insertRow('attendance_seasons', ['name' => 'R', 'from_date' => '2027-03-01', 'to_date' => '2027-03-30', 'office_start' => '10:00', 'office_end' => '16:00']),
            'change' => insertRow('profile_change_requests', $of + ['changes' => Crypt::encryptString('{"full_name":"New"}'), 'status' => 'pending']),
            'department' => $e->department_id,
            'designation' => $e->designation_id,
            'employmentType' => $e->employment_type_id,
            'job_listing' => insertRow('job_listings', ['title' => 'Editor', 'is_active' => true], 'pgsql'),
            'job_application' => insertRow('job_applications', ['name' => 'A', 'email' => 'a@example.com', 'resume_path' => 'people/file.pdf', 'resume_original_name' => 'cv.pdf', 'status' => 'new'], 'pgsql'),
            'cancellation' => insertRow('meal_cancellations', ['date' => '2026-12-01', 'note' => 'n'], 'pgsql'),
        ],
        'holidayMeal' => insertRow('meal_holidays', ['start_date' => '2026-12-25', 'end_date' => '2026-12-25'], 'pgsql'),
        'itemOffboarding' => insertRow('offboarding_items', ['offboarding_id' => $offboarding, 'title' => 't', 'sort_order' => 1]),
        'templateOffboarding' => insertRow('offboarding_templates', ['title' => 't', 'sort_order' => 1, 'is_active' => true]),
    ];
}

/** @param  array<string, mixed>  $records */
function urlFor(Route $route, array $records): string
{
    $name = (string) $route->getName();

    return '/'.ltrim(preg_replace_callback('/\{(\w+)\??\}/', fn (array $m): string => (string) match (true) {
        $m[1] === 'holiday' && str_contains($name, 'meal') => $records['holidayMeal'],
        $m[1] === 'item' && str_contains($name, 'offboarding') => $records['itemOffboarding'],
        $m[1] === 'template' && str_contains($name, 'setup') => $records['templateOffboarding'],
        default => $records['ids'][$m[1]] ?? 1,
    }, $route->uri()), '/');
}

/** Send one request and undo whatever it wrote, so the next one starts from the same records. */
function andUndo(callable $request): mixed
{
    DB::beginTransaction();
    DB::connection('admin')->beginTransaction();

    try {
        return $request();
    } finally {
        DB::connection('admin')->rollBack();
        DB::rollBack();
        // (refused input is flashed to the session; do not carry it into the next request)
        session()->flush();
    }
}

it('sends a signed-out visitor to sign in, for every operation', function (string $side) {
    $records = peopleRecords();
    $open = [];

    foreach (peopleRoutes($side) as $route) {
        $response = andUndo(fn () => $this->call($route->methods()[0], urlFor($route, $records)));
        $toLogin = $response->isRedirect() && str_contains((string) $response->headers->get('Location'), 'login');

        if (! $toLogin && ! in_array($response->getStatusCode(), [401, 403, 404], true)) {
            $open[] = "{$route->getName()} → {$response->getStatusCode()}";
        }
    }

    expect($open)->toBe([]);
})->with(['admin', 'staff']);

it('refuses every CMS operation to a staff account that holds no CMS permission', function () {
    $records = peopleRecords();
    [$nobody] = staffMember();
    $allowed = [];

    foreach (peopleRoutes('admin') as $route) {
        $status = andUndo(fn () => $this->actingAs($nobody, 'admin')->call($route->methods()[0], urlFor($route, $records))->getStatusCode());

        if ($status !== 403) {
            $allowed[] = "{$route->getName()} → {$status}";
        }
    }

    expect($allowed)->toBe([]);
});

it('keeps one employee out of another employee’s records in the portal', function () {
    $records = peopleRecords();
    [$intruder] = staffMember();
    $allowed = [];

    foreach (peopleRoutes('staff') as $route) {
        // (a company policy is everyone's to acknowledge, and an optional holiday everyone's to claim)
        if (! str_contains($route->uri(), '{') || in_array($route->getName(), ['staff.policies.acknowledge', 'staff.leave.optional'], true)) {
            continue;
        }

        // (judged inside: the session holding the error message is cleared afterwards)
        [$status, $refused] = andUndo(function () use ($intruder, $route, $records): array {
            $response = $this->actingAs($intruder, 'admin')->call($route->methods()[0], urlFor($route, $records), ['approve' => true, 'score' => 5, 'reply' => 'x', 'reason' => 'x', 'scores' => [1 => 5], 'period' => '2026-11']);
            $status = $response->getStatusCode();

            return [$status, in_array($status, [403, 404, 422], true) || ($response->isRedirect() && session()->has('errors'))];
        });

        if (! $refused) {
            $allowed[] = "{$route->getName()} → {$status}";
        }
    }

    expect($allowed)->toBe([]);
});

/** The field names one operation's controller validates, so junk reaches the real rules. */
function fieldsOf(Route $route): array
{
    preg_match_all("/'([a-z_]+)(?:\.\*)?'\s*=>\s*(?:\[|'(?:required|nullable|sometimes|in:|present))/", file_get_contents((new ReflectionClass(explode('@', $route->getActionName())[0]))->getFileName()), $found);

    return array_values(array_unique($found[1]));
}

it('never answers junk input with a server error', function (mixed $junk) {
    $records = peopleRecords();
    $mother = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
    $failed = [];

    foreach ([...peopleRoutes('admin'), ...peopleRoutes('staff')] as $route) {
        $as = str_starts_with((string) $route->getName(), 'staff.') ? $records['owner'] : $mother;
        $payload = $junk === null ? [] : array_fill_keys(fieldsOf($route), $junk);
        $response = andUndo(fn () => $this->actingAs($as, 'admin')->call($route->methods()[0], urlFor($route, $records), $payload));

        if ($response->getStatusCode() >= 500) {
            $failed[] = "{$route->getName()} → {$response->getStatusCode()} ".mb_substr((string) ($response->baseResponse->exception ?? null)?->getMessage(), 0, 160);
        }
    }

    expect($failed)->toBe([]);
})->with([
    'nothing at all' => [null],
    'plain text' => ['abc'],
    'a very long text' => [str_repeat('x', 30000)],
    'a list instead of a value' => [['a', ['b']]],
    'a huge number' => ['99999999999999999999'],
    'a negative number' => [-5],
    'an empty text' => [''],
]);
