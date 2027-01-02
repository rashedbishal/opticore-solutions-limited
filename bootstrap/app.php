<?php

use App\Console\Commands\AutoDeclineMealSelections;
use App\Console\Commands\BillRetainers;
use App\Console\Commands\CleanStorage;
use App\Console\Commands\CloseAttendanceDays;
use App\Console\Commands\ExpireOrderDrafts;
use App\Console\Commands\ExpireQuotations;
use App\Console\Commands\PostBooks;
use App\Console\Commands\PruneJobApplications;
use App\Console\Commands\PruneOldLogs;
use App\Console\Commands\PruneOrphanedCheckoutUploads;
use App\Console\Commands\RemindClientsToReply;
use App\Console\Commands\RemindEditApprovals;
use App\Console\Commands\RemindPayroll;
use App\Console\Commands\RetryDeferredTasks;
use App\Console\Commands\RunAutomation;
use App\Console\Commands\SendApprovalReminders;
use App\Console\Commands\SendClientDigests;
use App\Console\Commands\SendHrReminders;
use App\Console\Commands\SendInvoiceReminders;
use App\Console\Commands\SendMeetingReminders;
use App\Console\Commands\SendProjectAlerts;
use App\Console\Commands\SendStaffDigests;
use App\Console\Commands\WarmCache;
use App\Http\Middleware\AuthenticateCallingAppDevice;
use App\Http\Middleware\ClientApiUser;
use App\Http\Middleware\EnforceEmergencyControls;
use App\Http\Middleware\EnsureAdminHasPermission;
use App\Http\Middleware\EnsureAdminSessionIsCurrent;
use App\Http\Middleware\EnsureClientCompanyIsActive;
use App\Http\Middleware\GuardStaffSession;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PreventRequestsDuringMaintenance;
use App\Http\Middleware\RedirectWwwToMainHost;
use App\Http\Middleware\ScanUploads;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\StaffApiUser;
use App\Http\Middleware\VerifyMetaWebhookSignature;
use App\Leads\Console\Commands\CheckMetaTokens;
use App\Leads\Console\Commands\CleanupOrphanedLeadAttachments;
use App\Leads\Console\Commands\DetectLeadDuplicates;
use App\Leads\Console\Commands\FetchEmailLeads;
use App\Leads\Console\Commands\FetchFacebookLeadTest;
use App\Leads\Console\Commands\NurtureInactiveLeads;
use App\Leads\Console\Commands\RecalculateLeadScores;
use App\Leads\Console\Commands\ReconcileStaleLeadCalls;
use App\Leads\Console\Commands\RetryFailedEmailMessages;
use App\Leads\Console\Commands\SendLeadAlertNotifications;
use App\Leads\Console\Commands\SendTaskAlertNotifications;
use App\Leads\Console\Commands\SubscribeLeadgenWebhook;
use App\Leads\Support\LeadClock;
use App\Models\StagedThumbnail;
use App\Support\Blog\BlogContent;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Sentry\Laravel\Integration;
use Spatie\Health\Commands\DispatchQueueCheckJobsCommand;
use Spatie\Health\Commands\RunHealthChecksCommand;
use Spatie\Health\Commands\ScheduleCheckHeartbeatCommand;
use Spatie\Health\Models\HealthCheckResultHistoryItem;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        channels: __DIR__.'/../routes/channels.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Trust the proxy (nginx) for scheme/host/port so TLS termination is
        // recognised correctly — without this, Laravel sees HTTP instead of
        // HTTPS, session/cookie Secure flags are wrong, and broadcast channel
        // auth returns 403. Deliberately not trusting X-Forwarded-For: under
        // `at: '*'`, Laravel trusts whichever IP is currently REMOTE_ADDR as
        // "the proxy" on every request, which lets a client's own forged
        // X-Forwarded-For header override $request->ip() and bypass the IP
        // half of every rate limiter. REMOTE_ADDR is already the real client
        // IP here (nginx sets it via the FastCGI REMOTE_ADDR param), so
        // dropping X-Forwarded-For from the trusted set keeps IP-based
        // limiters accurate without affecting TLS/scheme detection.
        $middleware->trustProxies(
            at: '*',
            // (no X-Forwarded-Host: a client could send its own, and the reset and unlock links emailed to staff would then point at its site)
            headers: Request::HEADER_X_FORWARDED_PORT
                | Request::HEADER_X_FORWARDED_PROTO
                | Request::HEADER_X_FORWARDED_PREFIX,
            // (not HEADER_X_FORWARDED_AWS_ELB: that group contains the X-Forwarded-For bit, so it would trust a
            // client's forged X-Forwarded-For after all)
        );

        // The maintenance-mode check that lets the payment callbacks through (`deploy.sh` switches maintenance mode on
        // for every deploy; without this the gateway's /success and /ipn would answer 503). Laravel's own class is
        // replaced by ours, which carries the list of addresses that stay reachable.
        $middleware->replace(
            Illuminate\Foundation\Http\Middleware\PreventRequestsDuringMaintenance::class,
            PreventRequestsDuringMaintenance::class,
        );

        // Exclude the broadcasting auth endpoint from CSRF so the Pusher.js
        // authorizer (which sends JSON, not a form) is never blocked by CSRF.
        $middleware->validateCsrfTokens(except: [
            'broadcasting/auth',
            'success',
            'fail',
            'cancel',
            'ipn',
            'invoice-pay/*',
            'pay-via-ajax',
            'services/pay-via-ajax',
            'csp-report',
        ]);

        // `www.` goes to the main address before anything else runs
        $middleware->prepend(RedirectWwwToMainHost::class);

        $middleware->web(append: [
            ScanUploads::class,
            GuardStaffSession::class,
            EnforceEmergencyControls::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            SecurityHeaders::class,
            EnsureClientCompanyIsActive::class,
        ]);

        $middleware->alias([
            'client.api' => ClientApiUser::class,
            'staff.api' => StaffApiUser::class,
            'admin.permission' => EnsureAdminHasPermission::class,
            'verify.meta.signature' => VerifyMetaWebhookSignature::class,
            'calling-app.device' => AuthenticateCallingAppDevice::class,
            'admin.session' => EnsureAdminSessionIsCurrent::class,
        ]);

        $middleware->redirectTo(
            guests: fn (Request $request) => match (true) {
                $request->is('admin*') => route('admin.login'),
                $request->is('staff*') => route('staff.login'),
                default => '/login',
            },
            users: fn (Request $request) => match (true) {
                $request->is('admin*') => route('admin.home'),
                $request->is('staff*') => route('staff.home'),
                default => route('home'),
            },
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        Integration::handles($exceptions);

        $exceptions->respond(function (Response $response, Throwable $exception, Request $request) {
            // (the API and anything asking for JSON gets Laravel's own JSON answer, never a web page)
            if ($request->is('api/*') || ($request->expectsJson() && ! $request->header('X-Inertia'))) {
                return $response;
            }

            // A missing picture, script, font or video gets the plain error, not a whole rendered page: the browser only
            // wants the file, and rendering the error page (with its server-side render) for each one is wasted work.
            if ($request->is('storage/*') || in_array($request->header('Sec-Fetch-Dest'), ['image', 'script', 'style', 'font', 'video', 'audio', 'track', 'object', 'embed', 'manifest', 'worker', 'serviceworker', 'sharedworker'], true)) {
                return $response;
            }

            if ($exception instanceof HttpExceptionInterface && in_array($exception->getStatusCode(), [403, 404, 429, 500, 503])) {
                $cms = $request->is('admin', 'admin/*', 'staff', 'staff/*');

                return Inertia::render($cms ? 'CmsError' : 'Error', [
                    'status' => $exception->getStatusCode(),
                    'message' => $exception->getMessage() ?: null,
                ] + ($cms ? ['home' => $request->is('staff', 'staff/*') ? '/staff' : '/admin'] : []))
                    ->toResponse($request)
                    ->setStatusCode($exception->getStatusCode());
            }

            return $response;
        });
    })
    // Lead Management commands live in app/Leads, outside the
    // auto-discovered app/Console/Commands folder.
    ->withCommands([
        SendLeadAlertNotifications::class,
        CheckMetaTokens::class,
        SubscribeLeadgenWebhook::class,
        FetchFacebookLeadTest::class,
        FetchEmailLeads::class,
        RetryFailedEmailMessages::class,
        CleanupOrphanedLeadAttachments::class,
        SendTaskAlertNotifications::class,
        DetectLeadDuplicates::class,
        RecalculateLeadScores::class,
        NurtureInactiveLeads::class,
        ReconcileStaleLeadCalls::class,
    ])
    ->withSchedule(function (Schedule $schedule): void {
        // Re-prime all public-facing Redis caches every 50 minutes so the
        // 60-minute TTL never cold-misses in production (first request after
        // expiry would otherwise hit the DB directly and spike TTFB).
        // everyFiftyMinutes() isn't a real Schedule method (Laravel has no
        // built-in helper for non-hour-dividing intervals) — ->cron() is
        // the primitive every named frequency helper is built on, so this
        // runs at :00 and :50 past the hour, keeping the gap since the last
        // refresh at or under 50 minutes, safely inside the 60-minute TTL.
        $schedule->command(WarmCache::class)->cron('*/50 * * * *')->withoutOverlapping();

        // A restore closes the site; if its worker is killed nothing would open it again. Checked every minute, also while closed.
        // A sealed copy of both databases off this server every night (does nothing until OFFSITE_BACKUP_REMOTE is set).
        $schedule->command('backup:offsite')->dailyAt('02:15')->timezone('Asia/Dhaka')->withoutOverlapping(240)->runInBackground();
        $schedule->command('backup:rescue')->everyMinute()->evenInMaintenanceMode()->withoutOverlapping();

        // Clean up files pre-uploaded at checkout but never paid for
        // (user abandoned mid-flow or refreshed before clicking Pay Now).
        // everyTwentyMinutes() isn't real either; 20 evenly divides 60, so
        // this cron expression is a true, evenly-spaced every-20-minutes.
        $schedule->command(PruneOrphanedCheckoutUploads::class)->cron('*/20 * * * *');

        // Dated log files older than LOG_DAILY_DAYS (15) are deleted every night. The logger also does this when it
        // starts a new day's file, but only if something is logged that day; this makes it certain.
        $schedule->command(PruneOldLogs::class)->dailyAt('03:30')->withoutOverlapping();

        // Mother admin sets the daily lock time once and it applies every
        // day thereafter, so there's no fixed cron time to hang this off —
        // it has to poll. withoutOverlapping guards against a slow run
        // overlapping the next minute's tick; the command itself is
        // idempotent (only inserts rows for admins still missing one).
        $schedule->command(AutoDeclineMealSelections::class)->everyMinute()->withoutOverlapping();

        // Writes a fresh heartbeat timestamp every tick; Spatie Health's
        // ScheduleCheck (config: app/Providers/AppServiceProvider.php)
        // compares against it to detect the scheduler itself silently
        // dying — e.g. if the VPS's `* * * * * php artisan schedule:run`
        // crontab entry ever gets removed, nothing else here would notice.
        $schedule->command(ScheduleCheckHeartbeatCommand::class)->everyMinute();
        // The Queue check's test job: a worker that stopped shows up as a failed check within 5 minutes.
        $schedule->command(DispatchQueueCheckJobsCommand::class)->everyMinute();

        // Reminders on days 23 and 29 and expiry of unfinished order drafts.
        $schedule->command(ExpireOrderDrafts::class)->dailyAt('03:00')->withoutOverlapping();

        // Payment reminders for unpaid invoices, once each, at 9 am Dhaka time.
        $schedule->command(SendInvoiceReminders::class)->dailyAt('09:00')->timezone('Asia/Dhaka')->withoutOverlapping();
        $schedule->command(CloseAttendanceDays::class)->everyTenMinutes()->withoutOverlapping();
        $schedule->command(PruneJobApplications::class)->dailyAt('04:30')->timezone('Asia/Dhaka')->withoutOverlapping();
        $schedule->command(SendHrReminders::class)->dailyAt('08:45')->timezone('Asia/Dhaka')->withoutOverlapping();
        $schedule->command(SendMeetingReminders::class)->hourly()->withoutOverlapping();
        $schedule->command(PostBooks::class)->dailyAt('23:30')->timezone('Asia/Dhaka')->withoutOverlapping();
        $schedule->command(SendStaffDigests::class)->dailyAt('17:00')->timezone('Asia/Dhaka')->withoutOverlapping();
        $schedule->command(SendClientDigests::class)->dailyAt('18:05')->timezone('Asia/Dhaka');
        $schedule->command(RunAutomation::class)->hourly()->withoutOverlapping();
        $schedule->command(SendApprovalReminders::class)->dailyAt('10:00')->timezone('Asia/Dhaka')->withoutOverlapping();
        $schedule->command(RemindPayroll::class)->monthlyOn(9, '09:30')->timezone('Asia/Dhaka');
        $schedule->command(RemindEditApprovals::class)->dailyAt('10:00')->timezone('Asia/Dhaka');
        $schedule->command(RemindClientsToReply::class)->dailyAt('10:30')->timezone('Asia/Dhaka');
        $schedule->command(BillRetainers::class)->monthlyOn(1, '07:00')->timezone('Asia/Dhaka');
        $schedule->command(RetryDeferredTasks::class)->everyThirtyMinutes();
        $schedule->command(SendProjectAlerts::class)->dailyAt('08:30')->timezone('Asia/Dhaka')->withoutOverlapping();

        // Sent quotations past their validity become expired.
        $schedule->command(ExpireQuotations::class)->dailyAt('03:10')->withoutOverlapping();

        // Actually runs the checks and stores results for the /health
        // dashboard to display — the heartbeat above only feeds the
        // Schedule check, it doesn't run the checks themselves. Without
        // this, latestResults() stays null forever and the dashboard shows
        // nothing.
        $schedule->command(RunHealthChecksCommand::class)->everyMinute()->withoutOverlapping();
        // Every check writes a row each minute: keep only the days set in config/health.php, and a week of failed jobs.
        $schedule->command('model:prune', ['--model' => [HealthCheckResultHistoryItem::class]])->dailyAt('03:20')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();
        $schedule->command('queue:prune-failed', ['--hours' => 168])->weeklyOn(0, '04:30')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();

        // Lead Management: daily bell alerts for leads whose meeting or
        // follow-up reminder is showing (no-op while reminders are off).
        $schedule->command(SendLeadAlertNotifications::class)->dailyAt('08:00')->timezone(LeadClock::TIMEZONE);
        $schedule->command(SendTaskAlertNotifications::class)->dailyAt('08:00')->timezone(LeadClock::TIMEZONE);
        $schedule->command(DetectLeadDuplicates::class)->dailyAt('02:30')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();
        $schedule->command(RecalculateLeadScores::class)->dailyAt('03:00')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();
        $schedule->command(ReconcileStaleLeadCalls::class)->everyMinute()->withoutOverlapping(10);
        // Storage clean-up: certain leftovers + recycle-bin items over 7 days.
        // Pictures put into a blog post while writing it that no post ever kept are removed after a day.
        $schedule->call(fn () => app(BlogContent::class)->pruneUnsaved())->name('blog-images:prune')->dailyAt('04:10')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();
        $schedule->call(fn () => StagedThumbnail::prune())->name('staged-thumbnails:prune')->dailyAt('04:20')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();
        $schedule->command(CleanStorage::class)->dailyAt('04:00')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();
        $schedule->command(NurtureInactiveLeads::class)->dailyAt('08:00')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();

        // Daily read-only check of every Meta channel key (health warnings).
        $schedule->command(CheckMetaTokens::class)->dailyAt('03:00')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();

        // Email lead inboxes: queue due inbox checks, retry failed emails,
        // and remove attachment files whose lead was deleted.
        $schedule->command(FetchEmailLeads::class)->everyMinute()->withoutOverlapping();
        $schedule->command(RetryFailedEmailMessages::class)->everyFifteenMinutes()->withoutOverlapping();
        $schedule->command(CleanupOrphanedLeadAttachments::class)->dailyAt('04:00')->timezone(LeadClock::TIMEZONE)->withoutOverlapping();
    })
    ->create();
