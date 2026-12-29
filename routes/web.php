<?php

use App\Http\Controllers\Admin\AccountantReviewController as AdminAccountantReviewController;
use App\Http\Controllers\Admin\AccountingController as AdminAccountingController;
use App\Http\Controllers\Admin\AgencyCredentialController as AdminAgencyCredentialController;
use App\Http\Controllers\Admin\AgencySettingsController as AdminAgencySettingsController;
use App\Http\Controllers\Admin\AiAssistantController as AdminAiAssistantController;
use App\Http\Controllers\Admin\AnnouncementController as AdminAnnouncementController;
use App\Http\Controllers\Admin\ApplicationLogController as AdminApplicationLogController;
use App\Http\Controllers\Admin\AttendanceController as AdminAttendanceController;
use App\Http\Controllers\Admin\AuditLogController as AdminAuditLogController;
use App\Http\Controllers\Admin\AutomationController as AdminAutomationController;
use App\Http\Controllers\Admin\BankReconciliationController as AdminBankController;
use App\Http\Controllers\Admin\BlogController as AdminBlogController;
use App\Http\Controllers\Admin\BrandController;
use App\Http\Controllers\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Admin\ChatSessionController;
use App\Http\Controllers\Admin\ClientController;
use App\Http\Controllers\Admin\ClientReviewController as AdminClientReviewController;
use App\Http\Controllers\Admin\CompanyController as AdminCompanyController;
use App\Http\Controllers\Admin\ConfigurationController as AdminConfigurationController;
use App\Http\Controllers\Admin\ContactController as AdminContactController;
use App\Http\Controllers\Admin\CreditNoteController as AdminCreditNoteController;
use App\Http\Controllers\Admin\CustomerConversationController;
use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\DataDeletionController as AdminDataDeletionController;
use App\Http\Controllers\Admin\DeliverableController as AdminDeliverableController;
use App\Http\Controllers\Admin\DisciplineController as AdminDisciplineController;
use App\Http\Controllers\Admin\EmergencyController as AdminEmergencyController;
use App\Http\Controllers\Admin\EmployeeController as AdminEmployeeController;
use App\Http\Controllers\Admin\EmployeeDocumentController as AdminEmployeeDocumentController;
use App\Http\Controllers\Admin\EmployeeOffboardingController as AdminEmployeeOffboardingController;
use App\Http\Controllers\Admin\EvaluationController as AdminEvaluationController;
use App\Http\Controllers\Admin\ExpenseController as AdminExpenseController;
use App\Http\Controllers\Admin\FaqController as AdminFaqController;
use App\Http\Controllers\Admin\HolidayController as AdminHolidayController;
use App\Http\Controllers\Admin\HomeVideoController as AdminHomeVideoController;
use App\Http\Controllers\Admin\HrPaperworkController as AdminHrPaperworkController;
use App\Http\Controllers\Admin\InvoiceController as AdminInvoiceController;
use App\Http\Controllers\Admin\JobApplicationController as AdminJobApplicationController;
use App\Http\Controllers\Admin\JobListingController as AdminJobListingController;
use App\Http\Controllers\Admin\Leads\CallingAppPageController as AdminCallingAppPageController;
use App\Http\Controllers\Admin\Leads\CallingController as AdminLeadCallingController;
use App\Http\Controllers\Admin\Leads\CatalogController as AdminLeadCatalogController;
use App\Http\Controllers\Admin\Leads\LeadAdController as AdminLeadAdController;
use App\Http\Controllers\Admin\Leads\LeadAttachmentController as AdminLeadAttachmentController;
use App\Http\Controllers\Admin\Leads\LeadBulkController as AdminLeadBulkController;
use App\Http\Controllers\Admin\Leads\LeadCallController as AdminLeadCallController;
use App\Http\Controllers\Admin\Leads\LeadConsentController as AdminLeadConsentController;
use App\Http\Controllers\Admin\Leads\LeadController as AdminLeadController;
use App\Http\Controllers\Admin\Leads\LeadDuplicateController as AdminLeadDuplicateController;
use App\Http\Controllers\Admin\Leads\LeadImportController as AdminLeadImportController;
use App\Http\Controllers\Admin\Leads\LeadMessageController as AdminLeadMessageController;
use App\Http\Controllers\Admin\Leads\LeadNotificationController as AdminLeadNotificationController;
use App\Http\Controllers\Admin\Leads\LeadPipelineController as AdminLeadPipelineController;
use App\Http\Controllers\Admin\Leads\LeadSourceController as AdminLeadSourceController;
use App\Http\Controllers\Admin\Leads\ReportController as AdminLeadReportController;
use App\Http\Controllers\Admin\Leads\ScoringRuleController as AdminLeadScoringRuleController;
use App\Http\Controllers\Admin\Leads\TemplateController as AdminLeadTemplateController;
use App\Http\Controllers\Admin\LeadSettings\CallingAppSettingsController as AdminCallingAppSettingsController;
use App\Http\Controllers\Admin\LeadSettings\CurrencyController as AdminLeadCurrencyController;
use App\Http\Controllers\Admin\LeadSettings\GeneralController as AdminLeadGeneralSettingsController;
use App\Http\Controllers\Admin\LeadSettings\LeadStatusController as AdminLeadStatusController;
use App\Http\Controllers\Admin\LeadSettings\SourceController as AdminLeadSourceSettingsController;
use App\Http\Controllers\Admin\LeaveController as AdminLeaveController;
use App\Http\Controllers\Admin\LoginController as AdminLoginController;
use App\Http\Controllers\Admin\MealManagementController;
use App\Http\Controllers\Admin\MealReportController;
use App\Http\Controllers\Admin\MessageTemplateController as AdminMessageTemplateController;
use App\Http\Controllers\Admin\ModuleFlagController as AdminModuleFlagController;
use App\Http\Controllers\Admin\OfferController as AdminOfferController;
use App\Http\Controllers\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Admin\OrderRequestController as AdminOrderRequestController;
use App\Http\Controllers\Admin\OrganisationController as AdminOrganisationController;
use App\Http\Controllers\Admin\OverviewController as AdminOverviewController;
use App\Http\Controllers\Admin\PayrollController as AdminPayrollController;
use App\Http\Controllers\Admin\PendingPaymentController;
use App\Http\Controllers\Admin\PettyCashController as AdminPettyCashController;
use App\Http\Controllers\Admin\PortfolioController as AdminPortfolioController;
use App\Http\Controllers\Admin\PortfolioDetailsController as AdminPortfolioDetailsController;
use App\Http\Controllers\Admin\PortfolioSubCategoryController;
use App\Http\Controllers\Admin\ProfitController as AdminProfitController;
use App\Http\Controllers\Admin\ProjectClosureController as AdminProjectClosureController;
use App\Http\Controllers\Admin\ProjectController as AdminProjectController;
use App\Http\Controllers\Admin\ProjectFileController as AdminProjectFileController;
use App\Http\Controllers\Admin\ProjectMilestoneController as AdminProjectMilestoneController;
use App\Http\Controllers\Admin\ProjectRecoveryController as AdminProjectRecoveryController;
use App\Http\Controllers\Admin\ProjectTemplateController as AdminProjectTemplateController;
use App\Http\Controllers\Admin\QuotationController as AdminQuotationController;
use App\Http\Controllers\Admin\RecordHistoryController as AdminRecordHistoryController;
use App\Http\Controllers\Admin\RecycleBinController;
use App\Http\Controllers\Admin\RestoreBackupController as AdminRestoreBackupController;
use App\Http\Controllers\Admin\RetainerController as AdminRetainerController;
use App\Http\Controllers\Admin\RoleController as AdminRoleController;
use App\Http\Controllers\Admin\SectionController as AdminSectionController;
use App\Http\Controllers\Admin\ServiceController as AdminServiceController;
use App\Http\Controllers\Admin\ServiceOrderController as AdminServiceOrderController;
use App\Http\Controllers\Admin\SessionsController;
use App\Http\Controllers\Admin\StaffChatArchiveController as AdminStaffChatController;
use App\Http\Controllers\Admin\StorageCleanupController as AdminStorageCleanupController;
use App\Http\Controllers\Admin\SubscriptionController as AdminSubscriptionController;
use App\Http\Controllers\Admin\TaskController;
use App\Http\Controllers\Admin\TermsController as AdminTermsController;
use App\Http\Controllers\Admin\TestimonialController as AdminTestimonialController;
use App\Http\Controllers\Admin\TransactionController as AdminTransactionController;
use App\Http\Controllers\Admin\TwoFactorController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Admin\VendorController as AdminVendorController;
use App\Http\Controllers\Admin\ViewAsController;
use App\Http\Controllers\Admin\WebsiteSettingsController as AdminWebsiteSettingsController;
use App\Http\Controllers\Admin\WorkloadController as AdminWorkloadController;
use App\Http\Controllers\Api\V1\StaffApiController;
use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Auth\ResetPasswordController;
use App\Http\Controllers\Auth\SocialController;
use App\Http\Controllers\Auth\VerifyEmailController;
use App\Http\Controllers\BlogController;
use App\Http\Controllers\CareerController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\ClientMeetingController;
use App\Http\Controllers\ClientProjectController;
use App\Http\Controllers\ClientReviewController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\ConversationController;
use App\Http\Controllers\CspReportController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GooglePayCheckoutController;
use App\Http\Controllers\HireUsController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\InvoiceController;
use App\Http\Controllers\InvoicePaymentController;
use App\Http\Controllers\OfferController;
use App\Http\Controllers\OrderDraftController;
use App\Http\Controllers\OrderRequestController;
use App\Http\Controllers\PageController;
use App\Http\Controllers\PortfolioController;
use App\Http\Controllers\PortfolioSearchController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProjectRoomController;
use App\Http\Controllers\QuotationController;
use App\Http\Controllers\ServiceController;
use App\Http\Controllers\SitemapController;
use App\Http\Controllers\SslCommerzPaymentController;
use App\Http\Controllers\Staff\AccountSecurityController;
use App\Http\Controllers\Staff\ActivityController as StaffActivityController;
use App\Http\Controllers\Staff\AlertController as StaffAlertController;
use App\Http\Controllers\Staff\AnnouncementController as StaffAnnouncementController;
use App\Http\Controllers\Staff\AttendanceController as StaffAttendanceController;
use App\Http\Controllers\Staff\CallController as StaffCallController;
use App\Http\Controllers\Staff\ChatController as StaffChatController;
use App\Http\Controllers\Staff\DocumentController as StaffDocumentController;
use App\Http\Controllers\Staff\EditApprovalController;
use App\Http\Controllers\Staff\EvaluationController as StaffEvaluationController;
use App\Http\Controllers\Staff\ExpenseController as StaffExpenseController;
use App\Http\Controllers\Staff\LeaveController as StaffLeaveController;
use App\Http\Controllers\Staff\LoginController as StaffLoginController;
use App\Http\Controllers\Staff\MeetingController as StaffMeetingController;
use App\Http\Controllers\Staff\OrgChartController as StaffOrgChartController;
use App\Http\Controllers\Staff\PayslipController as StaffPayslipController;
use App\Http\Controllers\Staff\PortalController as StaffPortalController;
use App\Http\Controllers\Staff\ScreenController;
use App\Http\Controllers\Staff\TaskController as StaffTaskController;
use App\Http\Controllers\StaffAppDeviceController;
use App\Http\Controllers\SubscriptionController;
use App\Http\Middleware\RedirectAdminToPanel;
use App\Http\Middleware\TouchStaffPresence;
use App\Http\Middleware\ViewAsEmployee;
use App\Models\Brand;
use App\Models\Category;
use App\Models\HomeVideo;
use App\Models\Testimonial;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Spatie\Health\Http\Controllers\HealthCheckResultsController;

// Broadcasting Auth — accessible by web users and admins.
// CSRF is excluded for this route in bootstrap/app.php because the Pusher.js
// authorizer sends JSON (not a form post with _token).
Route::post('/broadcasting/auth', function (Request $request) {
    // Promote the admin guard to default so Broadcast::auth() resolves
    // the admin user when an admin is the one subscribing to a channel.
    if (auth('admin')->check()) {
        auth()->shouldUse('admin');
    }

    return Broadcast::auth($request);
})->middleware(['web', 'auth:web,admin']);

// Staff account recovery. Signed out, so outside the staff portal's session group.
Route::prefix('staff')->name('staff.')->group(function () {
    Route::middleware('guest:admin')->group(function () {
        Route::get('forgot-password', [AccountSecurityController::class, 'forgot'])->name('password.forgot');
        Route::post('forgot-password', [AccountSecurityController::class, 'sendReset'])->middleware('throttle:password-reset')->name('password.email');
        Route::get('reset-password/{token}', [AccountSecurityController::class, 'reset'])->name('password.reset');
        Route::post('reset-password', [AccountSecurityController::class, 'update'])->middleware('throttle:password-reset')->name('password.update');
    });
    Route::get('unlock/{admin}', [AccountSecurityController::class, 'unlock'])->whereNumber('admin')->middleware(['signed', 'throttle:10,1'])->name('unlock');
    Route::middleware('auth:admin')->group(function () {
        Route::get('password-expired', [AccountSecurityController::class, 'expired'])->name('password.expired');
        Route::post('password-expired', [AccountSecurityController::class, 'renew'])->middleware('throttle:two-factor')->name('password.renew');
    });
});

// Password re-confirmation, screen lock and problem reports for any signed-in staff account.
// A file shared by a 30-minute signed link (SEC-13). The signature is the permission.
Route::get('/shared/deliverables/{version}', [AdminDeliverableController::class, 'shared'])->middleware(['signed', 'throttle:30,1'])->name('shared.deliverable');

Route::middleware(['auth:admin', 'admin.session'])->prefix('screen')->name('screen.')->group(function () {
    Route::get('confirm-password', [ScreenController::class, 'confirm'])->name('confirm');
    Route::post('confirm-password', [ScreenController::class, 'confirmed'])->middleware('throttle:two-factor')->name('confirmed');
    Route::put('settings', [ScreenController::class, 'settings'])->middleware('throttle:two-factor')->name('settings');
    Route::post('lock', [ScreenController::class, 'lock'])->name('lock');
    Route::get('locked', [ScreenController::class, 'locked'])->name('locked');
    Route::post('unlock', [ScreenController::class, 'unlock'])->name('unlock');
    Route::post('report', [ScreenController::class, 'report'])->middleware('throttle:two-factor')->name('report');
    Route::get('reason', [ScreenController::class, 'reason'])->name('reason');
    Route::post('reason', [ScreenController::class, 'giveReason'])->name('reason.give');
    Route::get('reasons', [ScreenController::class, 'reasonList'])->name('reasons');
    Route::get('edit-approvals', [EditApprovalController::class, 'index'])->name('edit-approvals');
    Route::post('edit-approvals/{permission}', [EditApprovalController::class, 'decide'])->name('edit-approvals.decide');
    Route::put('reasons', [ScreenController::class, 'saveReasonList'])->name('reasons.save');
    Route::get('sessions', [SessionsController::class, 'index'])->name('sessions');
    Route::delete('sessions/{session}', [SessionsController::class, 'end'])->whereNumber('session')->name('sessions.end');
    Route::get('recycle-bin', [RecycleBinController::class, 'index'])->name('recycle-bin');
    Route::post('recycle-bin/{type}/{id}', [RecycleBinController::class, 'restore'])->name('recycle-bin.restore');
    Route::delete('recycle-bin/{type}/{id}', [RecycleBinController::class, 'erase'])->name('recycle-bin.erase');
});

// Two-step sign-in for staff. Outside `admin.session`, which sends people here.
Route::middleware('auth:admin')->prefix('two-factor')->name('two-factor.')->group(function () {
    Route::get('setup', [TwoFactorController::class, 'setup'])->name('setup');
    Route::post('setup', [TwoFactorController::class, 'confirm'])->middleware('throttle:two-factor')->name('confirm');
    Route::delete('setup', [TwoFactorController::class, 'disable'])->middleware('throttle:two-factor')->name('disable');
    Route::put('required', [TwoFactorController::class, 'requireForAll'])->name('required');
    Route::get('challenge', [TwoFactorController::class, 'challenge'])->name('challenge');
    Route::post('challenge', [TwoFactorController::class, 'verify'])->middleware('throttle:two-factor')->name('verify');
    Route::post('email', [TwoFactorController::class, 'email'])->middleware('throttle:two-factor')->name('email');
});

Route::get('/sitemap.xml', [SitemapController::class, 'index'])->name('sitemap');

// Design Lab — standalone sandbox for the next storefront design (see
// resources/js/design-lab). Public but unlisted: not linked anywhere, not in
// the sitemap, and sent with noindex. Kept outside RedirectAdminToPanel so
// staff can open it while logged in to the CMS. Unknown slugs are handled by
// the page itself (it falls back to the demo index).
// The services page started life as a demo here.
Route::redirect('/design-lab/start-services', '/services', 301);

Route::get('/design-lab/{demo?}', function (Request $request, ?string $demo = null) {
    $props = ['demo' => $demo];
    if ($demo === 'all-services') {
        $props['categories'] = Category::startPriceList();
    }
    $response = Inertia::render('DesignLab/Index', $props)->toResponse($request);
    $response->headers->set('X-Robots-Tag', 'noindex, nofollow');

    return $response;
})
    ->where('demo', '[a-z0-9-]+')
    ->name('design-lab');

// All website (non-admin) routes — admins are redirected to the panel.
Route::middleware(RedirectAdminToPanel::class)->group(function () {
    // The new home page (the OSL demo, built as its own React page: resources/js/new-home).
    Route::get('/', fn () => view('new-home', ['videos' => HomeVideo::forHomePage(), 'services' => Category::homeServiceButtons(), 'brands' => Brand::forNewHome(), 'testimonials' => Testimonial::forNewHome()]))->name('home');

    // Where Start Now leads (resources/js/start-services): /services, then the open category, then one sub service.
    // (the page of every price is stashed in the Design Lab: /design-lab/all-services)
    Route::redirect('/services/all', '/services');
    // (the earlier addresses, with Company or Individual in them, lead to the same pages without it)
    Route::get('/services/{audience}', fn () => redirect('/services', 301))->whereIn('audience', ['company', 'individual']);
    Route::get('/services/{audience}/{category}', fn (string $audience, string $category) => redirect("/services/{$category}", 301))->whereIn('audience', ['company', 'individual']);
    Route::get('/services/{audience}/{category}/{service}', fn (string $audience, string $category, string $service) => redirect("/services/{$category}/{$service}", 301))->whereIn('audience', ['company', 'individual', 'all']);
    Route::get('/services', fn () => Inertia::render('StartServices', ['services' => Category::startServices(), 'active' => null]))->name('startServices');
    Route::get('/services/{category}', function (string $category) {
        $services = Category::startServices();
        abort_unless(collect($services)->contains('slug', $category), 404);

        return Inertia::render('StartServices', ['services' => $services, 'active' => $category]);
    })->name('startServicesOpen');
    Route::get('/services/{category}/{service}', fn (string $category, string $service) => Inertia::render('StartServiceDetail', Category::startServiceDetail($category, $service) ?? abort(404)))->name('startServiceDetail');

    // The first addresses (/start-services) keep working too.
    Route::get('/start-services', fn () => redirect('/services', 301));
    Route::get('/start-services/all', fn () => redirect('/services', 301));
    Route::get('/start-services/{category}/{service}', fn (string $category, string $service) => redirect("/services/{$category}/{$service}", 301));

    // The current website's public pages live under /old-web (the home address "/" is reserved for the new page).
    // Route names are unchanged, so every generated link (route(), Wayfinder) carries the prefix by itself.
    Route::prefix('old-web')->group(function () {
        Route::get('/', [HomeController::class, 'index'])->name('oldWeb.home');
        Route::get('/blogs', [BlogController::class, 'index'])->name('blogs');
        Route::get('/blog/{slug}', [BlogController::class, 'show'])->name('blogShow');
        Route::get('/about-us', [PageController::class, 'aboutUs'])->name('aboutUs');
        Route::get('/career', [PageController::class, 'career'])->name('career');
        Route::get('/contact', [PageController::class, 'contact'])->name('contact');
        Route::get('/faq', [PageController::class, 'faq'])->name('faq');
        Route::get('/message-from-md', [PageController::class, 'messageFromMd'])->name('messageFromMd');
        Route::get('/privacy-policy', [PageController::class, 'privacyPolicy'])->name('privacyPolicy');
        Route::get('/terms-conditions', [PageController::class, 'termsConditions'])->name('termsConditions');

        // Hire Us Page Routes
        Route::get('/hire-us', [PageController::class, 'hireUs'])->name('hireUs');
        // 301s for corrected slug typo — must be before the {subcategory} wildcard
        Route::permanentRedirect('/hire-us/video-editing/weading-video-editing', '/old-web/hire-us/video-editing/wedding-video-editing');
        Route::get('/hire-us/{category}/{subcategory}', [HireUsController::class, 'showSubCategory'])
            ->where('category', '[a-z0-9-]+')
            ->name('hireUsSubCategory');

        // Portfolio public routes
        Route::get('/portfolio', [PortfolioController::class, 'index'])->name('portfolio');
        Route::get('/portfolio-search', PortfolioSearchController::class)->middleware('throttle:60,1')->name('portfolio.search');
        Route::get('/portfolio/{category}', [PortfolioController::class, 'showCategory'])
            ->where('category', '[a-z0-9-]+')
            ->name('portfolioCategory');
        // 301s for corrected slug typo — must be before the {subcategory} wildcard
        Route::permanentRedirect('/portfolio/video-editing/weading-video-editing', '/old-web/portfolio/video-editing/wedding-video-editing');
        Route::get('/portfolio/{category}/{subcategory}', [PortfolioController::class, 'showSubCategory'])
            ->where('category', '[a-z0-9-]+')
            ->name('portfolioSubCategory');
        Route::get('/portfolio-item/{portfolio}', [PortfolioController::class, 'preview'])->name('portfolioPreview');
    });

    // The pages' old addresses (bookmarks, search results, emailed links) lead to their new place under /old-web,
    // keeping whatever came after the address (for example ?q=logo).
    $legacy = fn (Request $request) => redirect('/old-web'.$request->getRequestUri(), 301);

    Route::permanentRedirect('/hire-us/video-editing/weading-video-editing', '/old-web/hire-us/video-editing/wedding-video-editing');
    Route::permanentRedirect('/portfolio/video-editing/weading-video-editing', '/old-web/portfolio/video-editing/wedding-video-editing');

    foreach ([
        '/blogs', '/blog/{slug}', '/about-us', '/career', '/contact', '/faq', '/message-from-md', '/privacy-policy',
        '/terms-conditions', '/hire-us', '/portfolio', '/portfolio-search', '/portfolio-item/{portfolio}',
        '/portfolio/{category}', '/portfolio/{category}/{subcategory}', '/hire-us/{category}/{subcategory}',
    ] as $path) {
        Route::get($path, $legacy)->where('category', '[a-z0-9-]+');
    }

    Route::post('/api/contact', [ContactController::class, 'store'])->name('contactStore')->middleware('throttle:5,1');
    Route::post('/api/career/apply', [CareerController::class, 'apply'])->name('careerApply')->middleware('throttle:3,1');
    Route::post('/chat', [ChatController::class, 'handleChat'])->name('chat')->middleware('throttle:12,1');

    // User Auth Routes
    Route::middleware('guest')->group(function () {
        Route::get('/login', [LoginController::class, 'create'])->name('login');
        Route::post('/login', [LoginController::class, 'store'])->middleware('throttle:login');
        Route::get('/register', [RegisterController::class, 'create'])->name('register');
        Route::post('/register', [RegisterController::class, 'store'])->middleware('throttle:register');
        Route::get('/forgot-password', [ForgotPasswordController::class, 'create'])->name('password.request');
        Route::post('/forgot-password', [ForgotPasswordController::class, 'store'])->name('password.email')->middleware('throttle:password-reset');
        Route::get('/reset-password/{token}', [ResetPasswordController::class, 'create'])->name('password.reset');
        Route::post('/reset-password', [ResetPasswordController::class, 'store'])->name('password.update')->middleware('throttle:password-reset');

        // Social Auth
        Route::get('/auth/{provider}/redirect', [SocialController::class, 'redirect'])->name('social.redirect');
        Route::get('/auth/{provider}/callback', [SocialController::class, 'callback'])->name('social.callback');
    });

    Route::middleware('auth')->group(function () {
        Route::post('/logout', [LoginController::class, 'destroy'])->name('logout');
        Route::get('/verify-email', [VerifyEmailController::class, 'notice'])->name('verification.notice');
        Route::get('/verify-email/{id}/{hash}', [VerifyEmailController::class, '__invoke'])->middleware('signed')->name('verification.verify');
        Route::post('/email/verification-notification', [VerifyEmailController::class, 'resend'])->middleware('throttle:6,1')->name('verification.send');
        Route::post('/email/verify-code', [VerifyEmailController::class, 'verifyCode'])->middleware('throttle:20,1')->name('verification.code');

        // The dashboard and the profile are for verified clients only (a client who has not entered the emailed code is
        // sent back to the verify screen)
        Route::middleware('verified')->group(function () {
            // User Dashboard
            Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
            Route::post('/dashboard/notices/{announcement}/dismiss', [DashboardController::class, 'dismissNotice'])->whereNumber('announcement')->name('dashboard.notices.dismiss');

            // Profile
            Route::get('/profile', [ProfileController::class, 'index'])->name('profile');
            Route::put('/profile', [ProfileController::class, 'update'])->name('profile.update');
            Route::post('/profile/company', [ProfileController::class, 'updateCompany'])->middleware('throttle:20,1')->name('profile.company');
            Route::put('/profile/password', [ProfileController::class, 'updatePassword'])->name('profile.password');
            Route::patch('/profile/preferences', [ProfileController::class, 'updatePreferences'])->name('profile.preferences');
            Route::delete('/profile', [ProfileController::class, 'deleteAccount'])->name('profile.delete');
            Route::post('/profile/data-deletion', [ProfileController::class, 'requestDataDeletion'])->middleware('throttle:3,1')->name('profile.data-deletion');
        });

        Route::get('/orders/{transaction}/invoice', [ProfileController::class, 'downloadInvoice'])->name('orders.invoice');
        Route::get('/orders/invoice/verify/{token}', [ProfileController::class, 'verifyInvoice'])->name('orders.invoice.verify');

        // Order drafts: unfinished order forms (verified clients only)
        Route::middleware('verified')->prefix('order-drafts')->name('order-drafts.')->group(function () {
            Route::get('/', [OrderDraftController::class, 'index'])->name('index');
            Route::post('/', [OrderDraftController::class, 'store'])->name('store');
            Route::get('/{draft}', [OrderDraftController::class, 'show'])->name('show');
            Route::put('/{draft}', [OrderDraftController::class, 'update'])->middleware('throttle:120,1')->name('update');
            Route::post('/{draft}/files', [OrderDraftController::class, 'upload'])->middleware('throttle:30,1')->name('files');
            Route::post('/{draft}/submit', [OrderDraftController::class, 'submit'])->middleware('throttle:10,1')->name('submit');
            Route::delete('/{draft}', [OrderDraftController::class, 'destroy'])->name('destroy');
        });

        // The client's projects and the files released to them
        Route::middleware('verified')->prefix('projects')->name('projects.')->group(function () {
            Route::get('/', [ClientProjectController::class, 'index'])->name('index');
            Route::get('/{project}', [ClientProjectController::class, 'show'])->name('show');
            Route::post('/{project}/review', [ClientProjectController::class, 'review'])->name('review');
            Route::post('/versions/{version}/decision', [ClientProjectController::class, 'decide'])->name('versions.decide');
            Route::get('/versions/{version}/download', [ClientProjectController::class, 'download'])->name('versions.download');
            Route::post('/{project}/messages', [ProjectRoomController::class, 'clientPost'])->middleware('throttle:60,1')->name('messages.store');
            Route::get('/messages/{message}/file', [ProjectRoomController::class, 'clientFile'])->name('messages.file');
        });

        Route::middleware('verified')->prefix('meetings')->name('meetings.')->group(function () {
            Route::get('/', [ClientMeetingController::class, 'index'])->name('index');
            Route::post('/{meeting}/response', [ClientMeetingController::class, 'respond'])->name('respond');
        });

        // Invoices issued to the client (verified clients only)
        Route::middleware('verified')->prefix('invoices')->name('invoices.')->group(function () {
            Route::get('/', [InvoiceController::class, 'index'])->name('index');
            Route::get('/{invoice}', [InvoiceController::class, 'show'])->name('show');
            Route::post('/{invoice}/pay', [InvoicePaymentController::class, 'start'])->name('pay');
            Route::get('/{invoice}/pdf', [InvoiceController::class, 'pdf'])->name('pdf');
            Route::get('/{invoice}/payments/{payment}/receipt', [InvoiceController::class, 'receipt'])->name('receipt');
        });

        // Quotations sent to the client (verified clients only)
        Route::middleware('verified')->prefix('quotations')->name('quotations.')->group(function () {
            Route::get('/', [QuotationController::class, 'index'])->name('index');
            Route::get('/{quotation}', [QuotationController::class, 'show'])->name('show');
            Route::get('/{quotation}/pdf', [QuotationController::class, 'pdf'])->name('pdf');
            Route::post('/{quotation}/approve', [QuotationController::class, 'approve'])->middleware('throttle:10,1')->name('approve');
            Route::post('/{quotation}/reject', [QuotationController::class, 'reject'])->middleware('throttle:10,1')->name('reject');
            Route::post('/{quotation}/renew', [QuotationController::class, 'renew'])->middleware('throttle:10,1')->name('renew');
        });

        // Sent order requests (verified clients only)
        Route::middleware('verified')->prefix('order-requests')->name('order-requests.')->group(function () {
            Route::get('/', [OrderRequestController::class, 'index'])->name('index');
            Route::get('/{orderRequest}', [OrderRequestController::class, 'show'])->name('show');
            Route::get('/{orderRequest}/files/{key}', [OrderRequestController::class, 'file'])->name('files');
        });

        // Checkout
        Route::get('/checkout', [CheckoutController::class, 'index'])->name('checkout');
        Route::get('/checkout/exchange-rate', [CheckoutController::class, 'exchangeRate'])->name('checkout.exchange-rate');
        Route::post('/checkout/upload-attachments', [CheckoutController::class, 'uploadAttachments'])->name('checkout.upload-attachments');

        // Google Pay (SSLCommerz Merchant Hosted Payment API)
        Route::get('/gpay/config', [GooglePayCheckoutController::class, 'config'])->name('gpay.config');
        Route::post('/gpay/charge', [GooglePayCheckoutController::class, 'charge'])->name('gpay.charge');

        // Client Reviews
        Route::post('/reviews', [ClientReviewController::class, 'store'])->name('reviews.store')->middleware('throttle:5,1');

        // User Chat Routes
        Route::post('/user-chat/init', [ConversationController::class, 'init'])->name('user.chat.init')->middleware('throttle:user-chat-presence');
        Route::get('/user-chat/{conversation}/messages', [ConversationController::class, 'fetchMessages'])->name('user.chat.messages')->middleware('throttle:user-chat-presence');
        Route::post('/user-chat/{conversation}/message', [ConversationController::class, 'sendMessage'])->name('user.chat.send')->middleware('throttle:user-chat-message');
        Route::post('/user-chat/{conversation}/read', [ConversationController::class, 'markAsRead'])->name('user.chat.read')->middleware('throttle:user-chat-presence');
        Route::post('/user-chat/ping', [ConversationController::class, 'pingOnline'])->name('user.chat.ping')->middleware('throttle:user-chat-presence');
        Route::post('/user-chat/offline', [ConversationController::class, 'goOffline'])->name('user.chat.offline')->middleware('throttle:user-chat-presence');
    });
});

// Subscription (public)
Route::get('/subscription/check', [SubscriptionController::class, 'check'])->name('subscription.check')->middleware('throttle:5,1');
Route::post('/subscription/subscribe', [SubscriptionController::class, 'subscribe'])->name('subscription.subscribe')->middleware('throttle:subscription');
Route::post('/subscription/unsubscribe', [SubscriptionController::class, 'unsubscribe'])->name('subscription.unsubscribe')->middleware('throttle:subscription');

// Subscription confirmation links — clicked from the emailed confirm link,
// never called by frontend JS, so only the signed signature (not a request
// middleware) proves the click came from that confirmation email.
Route::get('/subscription/confirm-subscribe', [SubscriptionController::class, 'confirmSubscribe'])
    ->name('subscription.confirm-subscribe')
    ->middleware('signed');
Route::get('/subscription/confirm-unsubscribe', [SubscriptionController::class, 'confirmUnsubscribe'])
    ->name('subscription.confirm-unsubscribe')
    ->middleware('signed');

Route::get('/chat/attachments/{message}/download', [ConversationController::class, 'downloadAttachment'])
    ->name('chat.attachment.download')
    ->middleware('auth:web,admin');

Route::get('/tasks/attachments/{taskAttachment}/download', [CheckoutController::class, 'downloadTaskAttachment'])
    ->name('task.attachment.download')
    ->middleware('auth:web,admin');

// Offer view — accessible by the offer's client (web) or any admin
Route::get('/offer/{token}', [OfferController::class, 'show'])
    ->name('offer.show')
    ->middleware('auth:web,admin');

// Offer accept / decline — client only
Route::middleware('auth')->group(function () {
    Route::post('/offer/{token}/accept', [OfferController::class, 'accept'])->name('offer.accept');
    Route::post('/offer/{token}/decline', [OfferController::class, 'decline'])->name('offer.decline');
});

// Offer edit — admin only. The route name isn't under the `admin.` prefix, so
// the permission middleware can't auto-derive a section key for it; the
// "customer-conversations" permission check happens explicitly inside
// OfferController::update() instead. `admin.session` still applies here so a
// demoted/revoked admin is force-logged-out immediately, same as every CMS route.
Route::put('/offer/{token}', [OfferController::class, 'update'])
    ->name('offer.update')
    ->middleware(['auth:admin', 'admin.session']);

// Admin Auth Routes
Route::prefix('admin')->name('admin.')->group(function () {
    Route::middleware('guest:admin')->group(function () {
        Route::get('/login', [AdminLoginController::class, 'create'])->name('login');
        Route::post('/login', [AdminLoginController::class, 'store'])->middleware('throttle:admin-login');
    });

    Route::middleware('auth:admin')->group(function () {
        Route::post('/logout', [AdminLoginController::class, 'destroy'])->name('logout');
    });
});

// Staff app (the phone app around /admin and /staff): register a phone for alerts / stop them.
Route::post('/staff-app/devices', [StaffAppDeviceController::class, 'store'])
    ->middleware(['auth:admin', 'admin.session', 'throttle:30,1'])
    ->name('staff-app.devices.store');
Route::post('/staff-app/devices/forget', [StaffAppDeviceController::class, 'forget'])
    ->middleware('throttle:30,1')
    ->name('staff-app.devices.forget');

// Employee portal: its own sign-in page, same staff accounts (Tier 0 ORG-03 B)
Route::prefix('staff')->name('staff.')->group(function () {
    Route::middleware('guest:admin')->group(function () {
        Route::get('/login', [StaffLoginController::class, 'create'])->name('login');
        Route::post('/login', [StaffLoginController::class, 'store'])->middleware('throttle:admin-login');
    });

    // Outside the group below, which refuses changes while viewing.
    Route::post('/view-as/stop', [ViewAsController::class, 'stop'])->middleware(['auth:admin', 'admin.session'])->name('view-as.stop');
    Route::middleware(['auth:admin', 'admin.session', TouchStaffPresence::class, ViewAsEmployee::class])->group(function () {
        Route::get('/', [StaffPortalController::class, 'home'])->name('home');
        Route::put('/home-layout', [StaffPortalController::class, 'saveLayout'])->name('home-layout');
        Route::get('/profile', [StaffPortalController::class, 'profile'])->name('profile');
        Route::put('/profile', [StaffPortalController::class, 'updateProfile'])->name('profile.update');
        Route::post('/api-token', [StaffApiController::class, 'issue'])->middleware('throttle:5,1')->name('api-token');
        Route::post('/logout', [StaffLoginController::class, 'destroy'])->name('logout');
        Route::post('/attendance/end', [StaffAttendanceController::class, 'end'])->name('attendance.end');
        Route::post('/attendance/break', [StaffAttendanceController::class, 'toggleBreak'])->name('attendance.break');
        Route::post('/attendance/extra-hours', [StaffAttendanceController::class, 'overtime'])->name('attendance.extra-hours')->middleware('throttle:staff-actions');
        Route::get('/attendance', [StaffAttendanceController::class, 'index'])->name('attendance');
        Route::post('/attendance/requests', [StaffAttendanceController::class, 'submit'])->name('attendance.submit')->middleware('throttle:staff-actions');
        Route::post('/attendance/requests/{attendanceRequest}/decision', [StaffAttendanceController::class, 'decide'])->name('attendance.decide');
        Route::get('/evaluations', [StaffEvaluationController::class, 'index'])->name('evaluations');
        Route::get('/evaluations/team/{member}', [StaffEvaluationController::class, 'score'])->name('evaluations.score');
        Route::post('/evaluations/team/{member}', [StaffEvaluationController::class, 'save'])->name('evaluations.save');
        Route::post('/evaluations/{evaluation}/appeal', [StaffEvaluationController::class, 'appeal'])->name('evaluations.appeal');
        Route::post('/evaluations/markers/{participant}', [StaffEvaluationController::class, 'mark'])->name('evaluations.mark');
        Route::get('/payslips', [StaffPayslipController::class, 'index'])->name('payslips');
        Route::get('/payslips/statement/{year}', [StaffPayslipController::class, 'statement'])->whereNumber('year')->name('payslips.statement');
        Route::get('/payslips/{payslip}/pdf', [StaffPayslipController::class, 'pdf'])->name('payslips.pdf');
        Route::put('/payslips/password', [StaffPayslipController::class, 'password'])->middleware('throttle:staff-actions')->name('payslips.password');
        Route::get('/expenses', [StaffExpenseController::class, 'index'])->name('expenses');
        Route::post('/expenses', [StaffExpenseController::class, 'store'])->name('expenses.store')->middleware('throttle:staff-actions');
        Route::post('/expenses/{expense}/decision', [StaffExpenseController::class, 'decide'])->name('expenses.decide');
        Route::get('/expenses/{expense}/receipt', [StaffExpenseController::class, 'receipt'])->name('expenses.receipt');
        Route::get('/chat/{room?}', [StaffChatController::class, 'index'])->name('chat');
        Route::post('/chat/direct', [StaffChatController::class, 'direct'])->name('chat.direct');
        Route::get('/call-check', fn () => Inertia::render('Staff/CallCheck'))->name('call-check');
        Route::post('/calls', [StaffCallController::class, 'store'])->middleware('throttle:20,1')->name('calls.store');
        Route::post('/calls/{call}/join', [StaffCallController::class, 'join'])->name('calls.join');
        Route::post('/calls/{call}/signal', [StaffCallController::class, 'signal'])->name('calls.signal');
        Route::post('/calls/{call}/leave', [StaffCallController::class, 'leave'])->name('calls.leave');
        Route::post('/chat/{room}/members', [StaffChatController::class, 'addMember'])->whereNumber('room')->name('chat.members');
        Route::post('/chat/{room}/leave', [StaffChatController::class, 'leave'])->whereNumber('room')->name('chat.leave');
        Route::put('/chat/presence', [StaffChatController::class, 'presence'])->name('chat.presence');
        Route::post('/chat/groups', [StaffChatController::class, 'group'])->name('chat.group');
        Route::get('/chat/files/{message}', [StaffChatController::class, 'file'])->name('chat.file');
        Route::post('/chat/{room}', [StaffChatController::class, 'send'])->middleware('throttle:120,1')->whereNumber('room')->name('chat.send');
        Route::get('/meetings', [StaffMeetingController::class, 'index'])->name('meetings');
        Route::post('/meetings', [StaffMeetingController::class, 'store'])->name('meetings.store');
        Route::get('/meetings/{meeting}', [StaffMeetingController::class, 'show'])->name('meetings.show');
        Route::post('/meetings/{meeting}/response', [StaffMeetingController::class, 'respond'])->name('meetings.respond');
        Route::put('/meetings/{meeting}/minutes', [StaffMeetingController::class, 'minutes'])->name('meetings.minutes');
        Route::post('/meetings/{meeting}/cancel', [StaffMeetingController::class, 'cancel'])->name('meetings.cancel');
        Route::post('/meetings/{meeting}/actions', [StaffMeetingController::class, 'addAction'])->name('meetings.actions.store');
        Route::post('/meetings/{meeting}/actions/{action}/toggle', [StaffMeetingController::class, 'toggleAction'])->name('meetings.actions.toggle');
        Route::post('/meetings/{meeting}/actions/{action}/task', [StaffMeetingController::class, 'actionToTask'])->name('meetings.actions.task');
        Route::get('/rooms/files/{message}', [ProjectRoomController::class, 'staffFile'])->name('rooms.file');
        Route::get('/rooms/{project?}', [ProjectRoomController::class, 'staffIndex'])->name('rooms');
        Route::post('/rooms/{project}', [ProjectRoomController::class, 'staffPost'])->middleware('throttle:60,1')->name('rooms.post');
        Route::get('/tasks', [StaffTaskController::class, 'index'])->name('tasks');
        Route::put('/tasks/{task}/status', [StaffTaskController::class, 'status'])->name('tasks.status');
        Route::put('/tasks/{task}/assignees', [StaffTaskController::class, 'assign'])->name('tasks.assign');
        Route::put('/team/{member}', [StaffTaskController::class, 'member'])->name('team.update');
        Route::post('/tasks/{task}/more-time', [StaffTaskController::class, 'askForTime'])->name('tasks.more-time');
        Route::post('/tasks/more-time/{extension}', [StaffTaskController::class, 'decideTime'])->name('tasks.more-time.decide');
        Route::post('/tasks/{task}/transfer', [StaffTaskController::class, 'offer'])->name('tasks.transfer');
        Route::post('/tasks/transfers/{transfer}', [StaffTaskController::class, 'answerTransfer'])->name('tasks.transfer.answer');
        Route::post('/tasks/{task}/flag', [StaffTaskController::class, 'flag'])->name('tasks.flag');
        Route::post('/tasks/flags/{flag}/resolve', [StaffTaskController::class, 'resolve'])->name('tasks.resolve');
        Route::post('/tasks/sub-projects/{subProject}/decision', [StaffTaskController::class, 'decide'])->name('tasks.decide');
        Route::post('/profile/changes', [StaffPortalController::class, 'requestChange'])->name('profile.changes')->middleware('throttle:staff-actions');
        Route::post('/profile/{kind}', [StaffPortalController::class, 'uploadImage'])->whereIn('kind', ['photo', 'signature'])->name('profile.upload')->middleware('throttle:staff-actions');
        Route::get('/profile/{kind}', [StaffPortalController::class, 'image'])->whereIn('kind', ['photo', 'signature'])->name('profile.image');
        Route::get('/alerts', [StaffAlertController::class, 'index'])->name('alerts');
        Route::get('/activity', [StaffActivityController::class, 'index'])->name('activity');
        Route::get('/org-chart', [StaffOrgChartController::class, 'index'])->name('org-chart');
        Route::put('/alerts/preference', [StaffAlertController::class, 'preference'])->name('alerts.preference');
        Route::post('/alerts/push', [StaffAlertController::class, 'subscribe'])->name('alerts.push');
        Route::get('/documents', [StaffDocumentController::class, 'index'])->name('documents');
        Route::get('/documents/{document}/download', [StaffDocumentController::class, 'download'])->name('documents.download');
        Route::post('/records/{record}/reply', [StaffDocumentController::class, 'respond'])->name('records.reply');
        Route::post('/policies/{policy}/acknowledge', [StaffDocumentController::class, 'acknowledge'])->name('policies.acknowledge');
        Route::get('/announcements', [StaffAnnouncementController::class, 'index'])->name('announcements');
        Route::post('/announcements', [StaffAnnouncementController::class, 'store'])->name('announcements.store');
        Route::get('/leave', [StaffLeaveController::class, 'index'])->name('leave');
        Route::post('/leave/optional-holidays/{holiday}', [StaffLeaveController::class, 'optionalHoliday'])->name('leave.optional');
        Route::post('/leave', [StaffLeaveController::class, 'store'])->name('leave.store')->middleware('throttle:staff-actions');
        Route::post('/leave/{leave}/cancel', [StaffLeaveController::class, 'cancel'])->name('leave.cancel');
        Route::post('/leave/{leave}/decision', [StaffLeaveController::class, 'decide'])->name('leave.decide');
    });
});

// CMS Admin Routes
Route::middleware(['auth:admin', 'admin.session', 'admin.permission'])->prefix('admin')->name('admin.')->group(function () {

    // `/admin` is the section cards (home); the dashboard now lives under
    // Management & Administration at /admin/dashboard.
    Route::get('/', [AdminSectionController::class, 'home'])->name('home');
    Route::get('sections/{section}', [AdminSectionController::class, 'show'])->name('sections.show');
    Route::get('dashboard', [AdminDashboardController::class, 'index'])->name('dashboard');
    Route::get('portfolio-credentials', [AdminAgencyCredentialController::class, 'index'])->name('portfolios.credentials.index');
    Route::post('portfolio-credentials', [AdminAgencyCredentialController::class, 'store'])->name('portfolios.credentials.store');
    Route::put('portfolio-credentials/{credential}', [AdminAgencyCredentialController::class, 'update'])->name('portfolios.credentials.update');
    Route::delete('portfolio-credentials/{credential}', [AdminAgencyCredentialController::class, 'destroy'])->name('portfolios.credentials.destroy');
    Route::get('portfolio-details', [AdminPortfolioDetailsController::class, 'index'])->name('portfolios.details.index');
    Route::put('portfolio-details/{portfolio}', [AdminPortfolioDetailsController::class, 'update'])->name('portfolios.details.update');
    Route::resource('portfolios', AdminPortfolioController::class)->except(['show']);
    Route::resource('categories', AdminCategoryController::class)->except(['show']);
    Route::post('categories/{category}/gallery', [AdminCategoryController::class, 'galleryStore'])->name('categories.gallery.store');
    Route::delete('categories/{category}/gallery/{item}', [AdminCategoryController::class, 'galleryDestroy'])->name('categories.gallery.destroy');
    Route::post('categories/{category}/floating-card-images', [AdminCategoryController::class, 'floatingCardImagesStore'])->name('categories.floating-card-images.store');
    Route::delete('categories/{category}/floating-card-images', [AdminCategoryController::class, 'floatingCardImagesDestroy'])->name('categories.floating-card-images.destroy');
    Route::resource('services', AdminServiceController::class)->except(['show']);
    Route::put('services/{service}/estimates', [AdminServiceController::class, 'estimates'])->name('services.estimates');
    Route::post('services/previews', [AdminServiceController::class, 'preview'])->name('services.previews');
    Route::get('announcements', [AdminAnnouncementController::class, 'index'])->name('announcements.index');
    Route::prefix('ai-assistant')->name('ai-assistant.')->group(function () {
        Route::get('/', [AdminAiAssistantController::class, 'index'])->name('index');
        Route::post('toggle', [AdminAiAssistantController::class, 'toggle'])->name('toggle');
        Route::post('translation', [AdminAiAssistantController::class, 'toggleTranslation'])->name('translation');
        Route::post('explanations', [AdminAiAssistantController::class, 'toggleExplanations'])->name('explanations');
        Route::put('handover', [AdminAiAssistantController::class, 'handover'])->name('handover');
        Route::post('knowledge', [AdminAiAssistantController::class, 'store'])->name('knowledge.store');
        Route::put('knowledge/{knowledge}', [AdminAiAssistantController::class, 'update'])->name('knowledge.update');
        Route::delete('knowledge/{knowledge}', [AdminAiAssistantController::class, 'destroy'])->name('knowledge.destroy');
        Route::post('knowledge/{knowledge}/approve', [AdminAiAssistantController::class, 'approve'])->name('knowledge.approve');
    });
    Route::prefix('automation')->name('automation.')->group(function () {
        Route::get('/', [AdminAutomationController::class, 'index'])->name('index');
        Route::post('/', [AdminAutomationController::class, 'store'])->name('store');
        Route::post('stop', [AdminAutomationController::class, 'stop'])->name('stop');
        Route::post('{rule}/status', [AdminAutomationController::class, 'status'])->name('status');
        Route::delete('{rule}', [AdminAutomationController::class, 'destroy'])->name('destroy');
    });
    Route::get('companies', [AdminCompanyController::class, 'index'])->name('companies.index');
    Route::post('companies', [AdminCompanyController::class, 'store'])->name('companies.store');
    Route::get('companies/{company}/trade-licence', [AdminCompanyController::class, 'tradeLicence'])->name('companies.licence');
    Route::put('companies/{company}/counselor', [AdminCompanyController::class, 'assign'])->name('companies.assign');
    Route::post('companies/industries', [AdminCompanyController::class, 'storeIndustry'])->name('companies.industries.store');
    Route::delete('companies/industries/{industry}', [AdminCompanyController::class, 'destroyIndustry'])->name('companies.industries.destroy');
    Route::post('companies/{company}/merge', [AdminCompanyController::class, 'merge'])->name('companies.merge');
    Route::put('companies/{company}/features', [AdminCompanyController::class, 'features'])->name('companies.features');
    Route::put('companies/{company}/billing', [AdminCompanyController::class, 'billing'])->name('companies.billing');
    Route::post('companies/{company}/suspend', [AdminCompanyController::class, 'suspend'])->name('companies.suspend');
    Route::post('companies/{company}/reinstate', [AdminCompanyController::class, 'reinstate'])->name('companies.reinstate');
    Route::get('change-history', [AdminAuditLogController::class, 'index'])->name('audit-log.index');
    Route::get('locked-accounts', [AccountSecurityController::class, 'locked'])->name('locked-accounts.index');
    Route::post('locked-accounts/{admin}', [AccountSecurityController::class, 'unlockByAdmin'])->where('admin', '[0-9]{1,18}')->name('locked-accounts.unlock');
    Route::get('agency-overview', [AdminOverviewController::class, 'index'])->name('agency-overview.index');
    Route::put('agency-overview/hidden', [AdminOverviewController::class, 'hide'])->name('agency-overview.hide');
    Route::get('staff-chat/{room?}', [AdminStaffChatController::class, 'index'])->name('staff-chat.index');
    Route::get('emergency', [AdminEmergencyController::class, 'index'])->name('emergency.index');
    Route::post('emergency/toggle', [AdminEmergencyController::class, 'toggle'])->name('emergency.toggle');
    Route::post('emergency/suspend', [AdminEmergencyController::class, 'suspend'])->name('emergency.suspend');
    Route::post('emergency/restore/{employee}', [AdminEmergencyController::class, 'restore'])->name('emergency.restore');
    Route::post('announcements', [AdminAnnouncementController::class, 'store'])->name('announcements.store');
    Route::prefix('expenses')->name('expenses.')->group(function () {
        Route::get('/', [AdminExpenseController::class, 'index'])->name('index');
        Route::post('categories', [AdminExpenseController::class, 'storeCategory'])->name('categories.store');
        Route::post('{expense}/decision', [AdminExpenseController::class, 'decide'])->name('decide');
        Route::post('{expense}/reimburse', [AdminExpenseController::class, 'reimburse'])->name('reimburse');
        Route::get('{expense}/receipt', [AdminExpenseController::class, 'receipt'])->name('receipt');
        Route::get('petty-cash', [AdminPettyCashController::class, 'index'])->name('petty-cash.index');
        Route::post('petty-cash', [AdminPettyCashController::class, 'store'])->name('petty-cash.store');
        Route::get('vendors', [AdminVendorController::class, 'index'])->name('vendors.index');
        Route::post('vendors', [AdminVendorController::class, 'storeVendor'])->name('vendors.store');
        Route::post('vendors/bills', [AdminVendorController::class, 'storeBill'])->name('vendors.bills.store');
        Route::post('vendors/bills/{bill}/payments', [AdminVendorController::class, 'pay'])->name('vendors.bills.pay');
        Route::post('vendors/bills/{bill}/void', [AdminVendorController::class, 'void'])->name('vendors.bills.void');
        Route::get('vendors/bills/{bill}/file', [AdminVendorController::class, 'file'])->name('vendors.bills.file');
    });
    Route::prefix('accounting')->name('accounting.')->group(function () {
        Route::post('close-year', [AdminAccountingController::class, 'closeYear'])->name('close-year');
        Route::post('reopen-books', [AdminAccountingController::class, 'reopenBooks'])->name('reopen-books');
        Route::get('review', [AdminAccountantReviewController::class, 'index'])->name('review.index');
        Route::post('review', [AdminAccountantReviewController::class, 'store'])->name('review.store');
        Route::get('review/chart', [AdminAccountantReviewController::class, 'chart'])->name('review.chart');
        Route::get('profit', [AdminProfitController::class, 'index'])->name('profit.index');
        Route::put('profit/{project}', [AdminProfitController::class, 'split'])->name('profit.split');
        Route::get('/', [AdminAccountingController::class, 'index'])->name('index');
        Route::get('journal', [AdminAccountingController::class, 'journal'])->name('journal');
        Route::get('journal/export', [AdminAccountingController::class, 'export'])->name('journal.export');
        Route::post('journal', [AdminAccountingController::class, 'store'])->name('journal.store');
        Route::post('journal/{entry}/reverse', [AdminAccountingController::class, 'reverse'])->name('journal.reverse');
        Route::post('sync', [AdminAccountingController::class, 'sync'])->name('sync');
        Route::get('bank', [AdminBankController::class, 'index'])->name('bank.index');
        Route::post('bank/import', [AdminBankController::class, 'import'])->name('bank.import');
        Route::post('bank/auto', [AdminBankController::class, 'auto'])->name('bank.auto');
        Route::post('bank/{line}/match', [AdminBankController::class, 'match'])->name('bank.match');
        Route::post('bank/{line}/unmatch', [AdminBankController::class, 'unmatch'])->name('bank.unmatch');
        Route::post('accounts', [AdminAccountingController::class, 'storeAccount'])->name('accounts.store');
    });
    Route::prefix('payroll')->name('payroll.')->group(function () {
        Route::get('/', [AdminPayrollController::class, 'index'])->name('index');
        Route::post('items', [AdminPayrollController::class, 'storeItem'])->name('items.store');
        Route::post('items/{item}/toggle', [AdminPayrollController::class, 'toggleItem'])->name('items.toggle');
        Route::post('runs', [AdminPayrollController::class, 'generate'])->name('generate');
        Route::get('runs/{run}', [AdminPayrollController::class, 'show'])->name('show');
        Route::post('runs/{run}/approval', [AdminPayrollController::class, 'requestApproval'])->name('approval');
        Route::post('runs/{run}/decision', [AdminPayrollController::class, 'decide'])->name('decide');
        Route::post('runs/{run}/paid', [AdminPayrollController::class, 'markPaid'])->name('paid');
        Route::post('runs/{run}/payslips/{payslip}/cash', [AdminPayrollController::class, 'cashPaid'])->name('cash');
        Route::post('runs/{run}/payslips/{payslip}/adjust', [AdminPayrollController::class, 'adjust'])->name('adjust');
        Route::post('runs/{run}/reopen', [AdminPayrollController::class, 'requestReopen'])->name('reopen');
        Route::post('runs/{run}/reopen/decision', [AdminPayrollController::class, 'decideReopen'])->name('reopen.decide');
        Route::post('salaries/{employee}', [AdminPayrollController::class, 'setSalary'])->name('salary');
        Route::put('bank/{employee}', [AdminPayrollController::class, 'setBank'])->name('bank');
        Route::post('advances', [AdminPayrollController::class, 'storeAdvance'])->name('advances.store');
        Route::post('advances/{advance}/stop', [AdminPayrollController::class, 'stopAdvance'])->name('advances.stop');
        Route::get('runs/{run}/bank-list', [AdminPayrollController::class, 'bankList'])->name('bank-list');
    });
    Route::prefix('evaluations')->name('evaluations.')->group(function () {
        Route::get('/', [AdminEvaluationController::class, 'index'])->name('index');
        Route::get('ranking', [AdminEvaluationController::class, 'ranking'])->name('ranking.index');
        Route::post('ranking', [AdminEvaluationController::class, 'scoreDepartment'])->name('ranking.score');
        Route::post('ranking/tie', [AdminEvaluationController::class, 'settleTie'])->name('ranking.tie');
        Route::post('winners', [AdminEvaluationController::class, 'pickWinner'])->name('winners.pick');
        Route::post('criteria', [AdminEvaluationController::class, 'storeCriterion'])->name('criteria.store');
        Route::put('criteria/{criterion}', [AdminEvaluationController::class, 'updateCriterion'])->name('criteria.update');
        Route::post('appeals/{appeal}', [AdminEvaluationController::class, 'resolveAppeal'])->name('appeals.resolve');
        Route::post('{evaluation}/publish', [AdminEvaluationController::class, 'publish'])->name('publish');
        Route::post('employees/{employee}/markers', [AdminEvaluationController::class, 'addMarker'])->name('markers.store');
        Route::delete('markers/{participant}', [AdminEvaluationController::class, 'removeMarker'])->name('markers.destroy');
        Route::get('employees/{employee}', [AdminEvaluationController::class, 'score'])->name('score');
        Route::post('employees/{employee}', [AdminEvaluationController::class, 'save'])->name('save');
    });
    Route::get('attendance', [AdminAttendanceController::class, 'index'])->name('attendance.index');
    Route::get('attendance/holidays', [AdminHolidayController::class, 'index'])->name('attendance.holidays.index');
    Route::post('attendance/holidays', [AdminHolidayController::class, 'store'])->name('attendance.holidays.store');
    Route::put('attendance/holidays/{holiday}', [AdminHolidayController::class, 'update'])->name('attendance.holidays.update');
    Route::delete('attendance/holidays/{holiday}', [AdminHolidayController::class, 'destroy'])->name('attendance.holidays.destroy');
    Route::get('attendance/leave', [AdminLeaveController::class, 'index'])->name('attendance.leave.index');
    Route::post('attendance/leave/types', [AdminLeaveController::class, 'storeType'])->name('attendance.leave.types.store');
    Route::put('attendance/leave/types/{type}', [AdminLeaveController::class, 'updateType'])->name('attendance.leave.types.update');
    Route::delete('attendance/leave/types/{type}', [AdminLeaveController::class, 'destroyType'])->name('attendance.leave.types.destroy');
    Route::put('attendance/leave/entitlements', [AdminLeaveController::class, 'setEntitlement'])->name('attendance.leave.entitlements');
    Route::put('attendance/leave/unit', [AdminLeaveController::class, 'setUnit'])->name('attendance.leave.unit');
    Route::post('attendance/leave/{leave}/decision', [AdminLeaveController::class, 'decide'])->name('attendance.leave.decide');
    Route::put('attendance/settings', [AdminAttendanceController::class, 'updateSettings'])->name('attendance.settings');
    Route::post('attendance/requests/{attendanceRequest}/decision', [AdminAttendanceController::class, 'decideRequest'])->name('attendance.requests.decide');
    Route::post('attendance/seasons', [AdminAttendanceController::class, 'storeSeason'])->name('attendance.seasons.store');
    Route::delete('attendance/seasons/{season}', [AdminAttendanceController::class, 'destroySeason'])->name('attendance.seasons.destroy');
    Route::post('attendance/remote-days', [AdminAttendanceController::class, 'toggleRemote'])->name('attendance.remote');
    Route::prefix('projects')->name('projects.')->group(function () {
        Route::get('/', [AdminProjectController::class, 'index'])->name('index');
        Route::post('/', [AdminProjectController::class, 'store'])->name('store');
        Route::get('closure-rules', [AdminProjectClosureController::class, 'rules'])->name('closure-rules');
        Route::get('workload', [AdminWorkloadController::class, 'index'])->name('workload');
        Route::put('workload/{employee}', [AdminWorkloadController::class, 'update'])->name('workload.update');
        Route::put('closure-rules', [AdminProjectClosureController::class, 'saveRule'])->name('closure-rules.save');
        Route::post('{project}/close', [AdminProjectClosureController::class, 'close'])->name('close');
        Route::post('{project}/reopen', [AdminProjectClosureController::class, 'reopen'])->name('reopen');
        Route::post('statuses', [AdminProjectController::class, 'storeStatus'])->name('statuses.store');
        Route::put('statuses/{status}', [AdminProjectController::class, 'updateStatus'])->name('statuses.update');
        Route::delete('statuses/{status}', [AdminProjectController::class, 'destroyStatus'])->name('statuses.destroy');
        Route::post('sub-projects/{subProject}/decision', [AdminProjectController::class, 'decide'])->name('sub-projects.decide');
        Route::post('sub-projects/{subProject}/tasks', [AdminProjectController::class, 'storeTask'])->name('tasks.store');
        Route::put('tasks/{task}', [AdminProjectController::class, 'updateTask'])->name('tasks.update');
        Route::delete('tasks/{task}', [AdminProjectController::class, 'destroyTask'])->name('tasks.destroy');
        Route::get('templates', [AdminProjectTemplateController::class, 'index'])->name('templates.index');
        Route::post('templates', [AdminProjectTemplateController::class, 'store'])->name('templates.store');
        Route::put('templates/{template}', [AdminProjectTemplateController::class, 'update'])->name('templates.update');
        Route::delete('templates/{template}', [AdminProjectTemplateController::class, 'destroy'])->name('templates.destroy');
        Route::get('templates/{template}/simulate', [AdminProjectTemplateController::class, 'simulate'])->name('templates.simulate');
        Route::post('templates/{template}/tasks', [AdminProjectTemplateController::class, 'storeTask'])->name('templates.tasks.store');
        Route::delete('templates/{template}/tasks/{task}', [AdminProjectTemplateController::class, 'destroyTask'])->name('templates.tasks.destroy');
        Route::post('{project}/apply-template', [AdminProjectTemplateController::class, 'apply'])->name('templates.apply');
        Route::put('{project}/revenue-allocation', [AdminProjectController::class, 'saveAllocation'])->name('allocation.save');
        Route::post('{project}/recovery-plans', [AdminProjectRecoveryController::class, 'store'])->name('recovery.store');
        Route::post('recovery-plans/{plan}/decide', [AdminProjectRecoveryController::class, 'decide'])->name('recovery.decide');
        Route::post('recovery-plans/{plan}/apply', [AdminProjectRecoveryController::class, 'apply'])->name('recovery.apply');
        Route::post('recovery-actions/{action}/tick', [AdminProjectRecoveryController::class, 'tick'])->name('recovery.tick');
        Route::post('{project}/milestones', [AdminProjectMilestoneController::class, 'store'])->name('milestones.store');
        Route::put('milestones/{milestone}', [AdminProjectMilestoneController::class, 'update'])->name('milestones.update');
        Route::post('milestones/{milestone}/complete', [AdminProjectMilestoneController::class, 'complete'])->name('milestones.complete');
        Route::post('milestones/{milestone}/move', [AdminProjectMilestoneController::class, 'move'])->name('milestones.move');
        Route::delete('milestones/{milestone}', [AdminProjectMilestoneController::class, 'destroy'])->name('milestones.destroy');
        Route::post('templates/{template}/duplicate', [AdminProjectTemplateController::class, 'duplicate'])->name('templates.duplicate');
        Route::post('templates/{template}/milestones', [AdminProjectTemplateController::class, 'storeMilestone'])->name('templates.milestones.store');
        Route::delete('templates/{template}/milestones/{milestone}', [AdminProjectTemplateController::class, 'destroyMilestone'])->name('templates.milestones.destroy');
        Route::get('{project}', [AdminProjectController::class, 'show'])->name('show');
        Route::put('{project}', [AdminProjectController::class, 'update'])->name('update');
        Route::post('{project}/sub-projects', [AdminProjectController::class, 'storeSubProject'])->name('sub-projects.store');
        Route::post('{project}/budget', [AdminProjectController::class, 'setBudget'])->name('budget.set');
        Route::post('{project}/budget/extra', [AdminProjectController::class, 'requestBudget'])->name('budget.request');
        Route::post('budget-requests/{budgetRequest}/decision', [AdminProjectController::class, 'decideBudget'])->name('budget.decide');
        Route::post('{project}/delivered', [AdminProjectController::class, 'deliver'])->name('delivered');
        Route::post('{project}/messages', [ProjectRoomController::class, 'adminPost'])->name('messages.store');
        Route::get('messages/{message}/file', [ProjectRoomController::class, 'adminFile'])->name('messages.file');
        Route::post('messages/{message}/translate', [ProjectRoomController::class, 'translate'])->middleware('throttle:30,1')->name('messages.translate');
        Route::post('{project}/room-members', [ProjectRoomController::class, 'addMember'])->name('room-members.store');
        Route::delete('{project}/room-members/{member}', [ProjectRoomController::class, 'removeMember'])->whereNumber('member')->name('room-members.destroy');
        Route::get('{project}/files', [AdminProjectFileController::class, 'index'])->name('files.index');
        Route::post('{project}/files', [AdminProjectFileController::class, 'store'])->name('files.store');
        Route::get('files/{file}/download', [AdminProjectFileController::class, 'download'])->name('files.download');
        Route::delete('files/{file}', [AdminProjectFileController::class, 'destroy'])->name('files.destroy');
        Route::post('{project}/hold', [AdminProjectController::class, 'requestHold'])->name('hold.request');
        Route::post('{project}/risk-explanation', [AdminProjectController::class, 'explainRisk'])->middleware('throttle:20,1')->name('risk.explain');
        Route::post('{project}/client-wait', [AdminProjectController::class, 'startClientWait'])->name('client-wait.start');
        Route::delete('{project}/client-wait', [AdminProjectController::class, 'endClientWait'])->name('client-wait.end');
        Route::post('holds/{hold}/decision', [AdminProjectController::class, 'decideHold'])->name('hold.decide');
        Route::post('holds/{hold}/end', [AdminProjectController::class, 'endHold'])->name('hold.end');
        Route::post('{project}/deliverables', [AdminDeliverableController::class, 'store'])->name('deliverables.store');
        Route::post('deliverables/{deliverable}/versions', [AdminDeliverableController::class, 'upload'])->name('deliverables.upload');
        Route::post('deliverables/{deliverable}/links', [AdminDeliverableController::class, 'uploadLink'])->name('deliverables.links.store');
        Route::post('deliverables/versions/{version}/share', [AdminDeliverableController::class, 'share'])->middleware('throttle:20,1')->name('deliverables.share');
        Route::put('deliverables/{deliverable}/revisions', [AdminDeliverableController::class, 'revisions'])->name('deliverables.revisions');
        Route::put('deliverables/versions/{version}/cause', [AdminDeliverableController::class, 'cause'])->name('deliverables.cause');
        Route::post('versions/{version}/review', [AdminDeliverableController::class, 'review'])->name('versions.review');
        Route::get('versions/{version}/download', [AdminDeliverableController::class, 'download'])->name('versions.download');
    });
    Route::post('employees/extra-fields', [AdminEmployeeController::class, 'addExtraField'])->name('employees.extra-fields.store');
    Route::put('employees/{employee}/extra-fields', [AdminEmployeeController::class, 'extraFields'])->name('employees.extra-fields.update');
    Route::put('employees/{employee}/departments', [AdminEmployeeController::class, 'departments'])->name('employees.departments.update');
    Route::put('employees/{employee}/off-days', [AdminEmployeeController::class, 'offDays'])->name('employees.off-days.update');
    Route::resource('employees', AdminEmployeeController::class)->only(['index', 'create', 'store', 'edit', 'update']);
    Route::get('clients/deletion-requests', [AdminDataDeletionController::class, 'index'])->name('clients.deletion-requests.index');
    Route::post('clients/deletion-requests/{id}/anonymise', [AdminDataDeletionController::class, 'anonymise'])->whereNumber('id')->name('clients.deletion-requests.anonymise');
    Route::post('clients/deletion-requests/{id}/refuse', [AdminDataDeletionController::class, 'refuse'])->whereNumber('id')->name('clients.deletion-requests.refuse');
    Route::post('employees/suspend', [AdminEmployeeController::class, 'suspend'])->name('employees.suspend');
    Route::post('employees/reinstate', [AdminEmployeeController::class, 'reinstate'])->name('employees.reinstate');
    Route::get('employees/discipline', [AdminDisciplineController::class, 'index'])->name('employees.discipline.index');
    Route::post('employees/discipline', [AdminDisciplineController::class, 'store'])->name('employees.discipline.store');
    Route::post('employees/discipline/{record}/withdraw', [AdminDisciplineController::class, 'withdraw'])->name('employees.discipline.withdraw');
    Route::get('employees/paperwork', [AdminHrPaperworkController::class, 'index'])->name('employees.paperwork.index');
    Route::post('employees/paperwork/templates', [AdminHrPaperworkController::class, 'storeTemplate'])->name('employees.paperwork.templates.store');
    Route::delete('employees/paperwork/templates/{template}', [AdminHrPaperworkController::class, 'destroyTemplate'])->name('employees.paperwork.templates.destroy');
    Route::post('employees/paperwork/templates/{template}/generate', [AdminHrPaperworkController::class, 'generate'])->name('employees.paperwork.templates.generate');
    Route::post('employees/paperwork/changes/{change}', [AdminHrPaperworkController::class, 'decideChange'])->name('employees.paperwork.changes.decide');
    Route::get('employees/documents', [AdminEmployeeDocumentController::class, 'index'])->name('employees.documents.index');
    Route::post('employees/documents/policies', [AdminEmployeeDocumentController::class, 'storePolicy'])->name('employees.documents.policies.store');
    Route::post('employees/documents/policies/{policy}/toggle', [AdminEmployeeDocumentController::class, 'togglePolicy'])->name('employees.documents.policies.toggle');
    Route::get('employees/documents/{document}/download', [AdminEmployeeDocumentController::class, 'download'])->name('employees.documents.download');
    Route::delete('employees/documents/{document}', [AdminEmployeeDocumentController::class, 'destroy'])->name('employees.documents.destroy');
    Route::post('employees/{employee}/documents', [AdminEmployeeDocumentController::class, 'store'])->name('employees.documents.store');
    Route::post('employees/{employee}/view-as', [ViewAsController::class, 'start'])->name('employees.view-as');
    Route::get('employees/{employee}/offboarding', [AdminEmployeeOffboardingController::class, 'show'])->name('employees.offboarding.show');
    Route::post('employees/{employee}/offboarding', [AdminEmployeeOffboardingController::class, 'start'])->name('employees.offboarding.start');
    Route::put('employees/{employee}/offboarding/items/{item}', [AdminEmployeeOffboardingController::class, 'tick'])->name('employees.offboarding.tick');
    Route::put('employees/{employee}/offboarding/{offboarding}/settlement', [AdminEmployeeOffboardingController::class, 'settlement'])->name('employees.offboarding.settlement');
    Route::post('employees/{employee}/offboarding/{offboarding}/cancel', [AdminEmployeeOffboardingController::class, 'cancel'])->name('employees.offboarding.cancel');
    Route::post('employees/{employee}/offboarding/{offboarding}/complete', [AdminEmployeeOffboardingController::class, 'complete'])->name('employees.offboarding.complete');
    Route::prefix('employee-setup')->name('employees.setup.')->group(function () {
        Route::post('checklist', [AdminOrganisationController::class, 'storeTemplate'])->name('checklist.store');
        Route::put('checklist/{template}', [AdminOrganisationController::class, 'updateTemplate'])->name('checklist.update');
        Route::delete('checklist/{template}', [AdminOrganisationController::class, 'destroyTemplate'])->name('checklist.destroy');
        Route::get('/', [AdminOrganisationController::class, 'index'])->name('index');
        Route::post('departments', [AdminOrganisationController::class, 'storeDepartment'])->name('departments.store');
        Route::put('departments/{department}', [AdminOrganisationController::class, 'updateDepartment'])->name('departments.update');
        Route::delete('departments/{department}', [AdminOrganisationController::class, 'destroyDepartment'])->name('departments.destroy');
        Route::post('designations', [AdminOrganisationController::class, 'storeDesignation'])->name('designations.store');
        Route::put('designations/{designation}', [AdminOrganisationController::class, 'updateDesignation'])->name('designations.update');
        Route::delete('designations/{designation}', [AdminOrganisationController::class, 'destroyDesignation'])->name('designations.destroy');
        Route::post('employment-types', [AdminOrganisationController::class, 'storeEmploymentType'])->name('employment-types.store');
        Route::put('employment-types/{employmentType}', [AdminOrganisationController::class, 'updateEmploymentType'])->name('employment-types.update');
        Route::delete('employment-types/{employmentType}', [AdminOrganisationController::class, 'destroyEmploymentType'])->name('employment-types.destroy');
    });
    Route::get('history/{type}/{id}', [AdminRecordHistoryController::class, 'show'])->name('history.show');
    Route::get('retainers', [AdminRetainerController::class, 'index'])->name('invoices.retainers.index');
    Route::post('retainers', [AdminRetainerController::class, 'store'])->name('invoices.retainers.store');
    Route::post('retainers/{retainer}/toggle', [AdminRetainerController::class, 'toggle'])->name('invoices.retainers.toggle');
    Route::get('service-orders', [AdminServiceOrderController::class, 'index'])->name('invoices.orders.index');
    Route::post('service-orders/{order}/cancel', [AdminServiceOrderController::class, 'cancel'])->name('invoices.orders.cancel');
    Route::post('service-orders/{order}/refund', [AdminServiceOrderController::class, 'refund'])->name('invoices.orders.refund');
    Route::post('service-orders/{order}/suspend', [AdminServiceOrderController::class, 'suspend'])->name('invoices.orders.suspend');
    Route::resource('invoices', AdminInvoiceController::class)->only(['index', 'show']);
    Route::post('invoices/{invoice}/issue', [AdminInvoiceController::class, 'issue'])->name('invoices.issue');
    Route::post('invoices/{invoice}/payments', [AdminInvoiceController::class, 'recordPayment'])->name('invoices.payments.store');
    Route::post('invoices/{invoice}/void', [AdminInvoiceController::class, 'void'])->name('invoices.void');
    Route::post('invoices/{invoice}/credit-notes', [AdminCreditNoteController::class, 'store'])->name('invoices.credit-notes.store');
    Route::post('invoices/credit-notes/{creditNote}/decision', [AdminCreditNoteController::class, 'decide'])->name('invoices.credit-notes.decide');
    Route::put('invoices/{invoice}/dispute', [AdminCreditNoteController::class, 'dispute'])->name('invoices.dispute');
    Route::get('invoices/{invoice}/pdf', [AdminInvoiceController::class, 'pdf'])->name('invoices.pdf');
    Route::get('invoices/{invoice}/payments/{payment}/receipt', [AdminInvoiceController::class, 'receipt'])->name('invoices.payments.receipt');
    Route::get('invoices/{invoice}/payments/{payment}/certificate', [AdminInvoiceController::class, 'certificate'])->name('invoices.payments.certificate');
    Route::resource('order-requests', AdminOrderRequestController::class)->only(['index', 'show']);
    Route::post('order-requests/{order_request}/assign', [AdminOrderRequestController::class, 'assign'])->name('order-requests.assign');
    Route::get('order-requests/{order_request}/files/{key}', [AdminOrderRequestController::class, 'file'])->name('order-requests.files');
    Route::resource('order-requests.quotations', AdminQuotationController::class)->only(['create', 'store', 'show', 'update']);
    Route::post('order-requests/{order_request}/quotations/{quotation}/send', [AdminQuotationController::class, 'send'])->name('order-requests.quotations.send');
    Route::post('order-requests/{order_request}/quotations/{quotation}/confirm-delivery', [AdminQuotationController::class, 'confirmDelivery'])->name('order-requests.quotations.confirm-delivery');
    Route::post('order-requests/{order_request}/quotations/{quotation}/revise', [AdminQuotationController::class, 'revise'])->name('order-requests.quotations.revise');
    Route::put('order-requests/{order_request}/quotations/{quotation}/wording', [AdminQuotationController::class, 'wording'])->name('order-requests.quotations.wording');
    Route::post('order-requests/{order_request}/quotations/{quotation}/decide', [AdminQuotationController::class, 'decide'])->name('order-requests.quotations.decide');
    Route::post('services/{service}/publish', [AdminServiceController::class, 'publish'])->name('services.publish');
    Route::resource('sub-categories', PortfolioSubCategoryController::class)->except(['show']);
    Route::post('sub-categories/{sub_category}/gallery', [PortfolioSubCategoryController::class, 'galleryStore'])->name('sub-categories.gallery.store');
    Route::delete('sub-categories/{sub_category}/gallery/{portfolio}', [PortfolioSubCategoryController::class, 'galleryDestroy'])->name('sub-categories.gallery.destroy');
    Route::resource('blogs', AdminBlogController::class)->except(['show']);
    Route::resource('faqs', AdminFaqController::class);
    Route::resource('job-listings', AdminJobListingController::class);
    Route::resource('job-applications', AdminJobApplicationController::class)->only(['index', 'update', 'destroy']);
    Route::get('job-applications/{job_application}/resume', [AdminJobApplicationController::class, 'downloadResume'])->name('job-applications.resume');
    Route::resource('brands', BrandController::class)->except(['show', 'create', 'edit']);
    Route::resource('home-videos', AdminHomeVideoController::class)->only(['index', 'store', 'update', 'destroy'])->parameters(['home-videos' => 'home_video']);
    Route::post('home-videos/{home_video}/move', [AdminHomeVideoController::class, 'move'])->name('home-videos.move');
    Route::resource('chats', ChatSessionController::class)->only(['index', 'show', 'destroy']);
    Route::resource('contacts', AdminContactController::class)->only(['index', 'destroy']);
    Route::resource('users', UserController::class)->except(['show'])->where(['user' => '[0-9]{1,18}']);
    Route::get('/roles', [AdminRoleController::class, 'index'])->name('roles.index');
    Route::post('/roles', [AdminRoleController::class, 'store'])->name('roles.store');
    Route::put('/roles/{role}', [AdminRoleController::class, 'update'])->where('role', '[0-9]{1,18}')->name('roles.update');
    Route::delete('/roles/{role}', [AdminRoleController::class, 'destroy'])->where('role', '[0-9]{1,18}')->name('roles.destroy');
    Route::get('clients', [ClientController::class, 'index'])->name('clients.index');
    Route::get('clients/{user}', [ClientController::class, 'show'])->name('clients.show')->withTrashed();
    Route::delete('clients/{user}', [ClientController::class, 'destroy'])->name('clients.destroy')->withTrashed();
    Route::get('tasks/user-search', [TaskController::class, 'userSearch'])->name('tasks.user-search');
    Route::resource('tasks', TaskController::class);

    // Customer Support Chat Routes
    Route::get('/customer-conversations', [CustomerConversationController::class, 'index'])->name('customer-conversations.index');
    Route::get('/api/customer-conversations', [CustomerConversationController::class, 'getConversations'])->name('customer-conversations.list');
    Route::get('/api/customer-conversations/{conversation}/messages', [CustomerConversationController::class, 'fetchMessages'])->name('customer-conversations.messages');
    Route::post('/api/customer-conversations/{conversation}/message', [CustomerConversationController::class, 'sendMessage'])->name('customer-conversations.send');
    Route::post('/api/customer-conversations/{conversation}/read', [CustomerConversationController::class, 'markAsRead'])->name('customer-conversations.read');
    Route::post('/api/customer-conversations/ping', [CustomerConversationController::class, 'pingOnline'])->name('customer-conversations.ping');
    Route::post('/api/customer-conversations/{conversation}/offer', [AdminOfferController::class, 'store'])->name('customer-conversations.offer.store');
    Route::delete('/api/customer-conversations/{conversation}/offer/{message}', [AdminOfferController::class, 'destroy'])->name('customer-conversations.offer.destroy');
    Route::get('/api/customer-conversations/{conversation}/current-orders', [CustomerConversationController::class, 'currentOrders'])->name('customer-conversations.current-orders');
    Route::get('/api/customer-conversations/{conversation}/pending-payments', [PendingPaymentController::class, 'index'])->name('customer-conversations.pending-payments.index');
    Route::delete('/api/customer-conversations/{conversation}/pending-payments/{pendingPayment}', [PendingPaymentController::class, 'destroy'])->name('customer-conversations.pending-payments.destroy');
    Route::delete('/api/customer-conversations/{conversation}', [CustomerConversationController::class, 'destroy'])->name('customer-conversations.destroy');

    Route::resource('testimonials', AdminTestimonialController::class)->except(['show']);

    Route::get('orders', [AdminOrderController::class, 'index'])->name('orders.index');
    Route::delete('orders/erase', [AdminOrderController::class, 'erase'])->name('orders.erase');
    Route::delete('orders/clear-all', [AdminOrderController::class, 'clearAll'])->name('orders.clear-all');
    Route::get('transactions', [AdminTransactionController::class, 'index'])->name('transactions.index');
    Route::delete('transactions/erase', [AdminTransactionController::class, 'erase'])->name('transactions.erase');
    Route::delete('transactions/clear-all', [AdminTransactionController::class, 'clearAll'])->name('transactions.clear-all');
    Route::get('transactions/{transaction}/invoice', [AdminTransactionController::class, 'downloadInvoice'])->name('transactions.invoice');

    // Client Review Control
    Route::get('/client-reviews', [AdminClientReviewController::class, 'index'])->name('client-reviews.index');
    Route::delete('/client-reviews/{clientReview}', [AdminClientReviewController::class, 'destroy'])->name('client-reviews.destroy');
    Route::post('/client-reviews/reorder', [AdminClientReviewController::class, 'reorder'])->name('client-reviews.reorder');

    // Site Configuration
    Route::get('/configuration', [AdminConfigurationController::class, 'index'])->name('configuration.index');
    Route::get('/website-settings', [AdminWebsiteSettingsController::class, 'index'])->name('website-settings.index');
    Route::put('/website-settings', [AdminWebsiteSettingsController::class, 'update'])->name('website-settings.update');
    Route::get('/configuration/restore', [AdminRestoreBackupController::class, 'index'])->name('configuration.restore.index');
    Route::post('/configuration/restore', [AdminRestoreBackupController::class, 'store'])->name('configuration.restore.store');
    Route::get('/configuration/agency', [AdminAgencySettingsController::class, 'edit'])->name('configuration.agency.edit');
    Route::put('/configuration/agency', [AdminAgencySettingsController::class, 'update'])->name('configuration.agency.update');
    Route::get('/configuration/modules', [AdminModuleFlagController::class, 'index'])->name('configuration.modules.index');
    Route::put('/configuration/modules/{module}', [AdminModuleFlagController::class, 'update'])->name('configuration.modules.update');
    Route::get('/configuration/terms', [AdminTermsController::class, 'index'])->name('configuration.terms.index');
    Route::post('/configuration/terms', [AdminTermsController::class, 'store'])->name('configuration.terms.store');
    Route::get('/configuration/messages', [AdminMessageTemplateController::class, 'index'])->name('configuration.messages.index');
    Route::put('/configuration/messages/{key}', [AdminMessageTemplateController::class, 'update'])->name('configuration.messages.update');
    Route::delete('/configuration/messages/{key}', [AdminMessageTemplateController::class, 'destroy'])->name('configuration.messages.destroy');
    Route::get('/configuration/backup', [AdminConfigurationController::class, 'downloadBackup'])->name('configuration.backup');

    // Storage clean-up (mother admin only — also enforced by
    // EnsureAdminHasPermission and the controller).
    Route::prefix('storage-cleanup')->name('storage-cleanup.')->controller(AdminStorageCleanupController::class)->group(function () {
        Route::get('/', 'index')->name('index');
        Route::get('preview', 'preview')->name('preview');
        Route::post('recycle', 'recycle')->name('recycle');
        Route::post('run', 'runAutomatic')->name('run');
        Route::delete('bin', 'empty')->name('empty');
        Route::get('bin/{item}', 'previewRecycled')->name('bin.preview')->whereUlid('item');
        Route::post('bin/{item}/restore', 'restore')->name('bin.restore')->whereUlid('item');
        Route::delete('bin/{item}', 'destroy')->name('bin.destroy')->whereUlid('item');
    });

    // Application Log (mother admin only — also enforced by
    // EnsureAdminHasPermission and the controller).
    Route::prefix('application-log')->name('application-log.')->controller(AdminApplicationLogController::class)->group(function () {
        Route::get('/', 'index')->name('index');
        Route::delete('entries', 'destroy')->name('destroy');
        Route::delete('/', 'clear')->name('clear');
        Route::delete('files', 'destroyFile')->name('files.destroy')->middleware('throttle:6,1,log-file-delete');
    });

    // Lead Management. Route-name keys `leads` (any lead role) and
    // `lead-settings` (mother admin only) are enforced by
    // EnsureAdminHasPermission, never by the AdminPermissions list.
    Route::prefix('leads')->name('leads.')->group(function () {
        Route::get('notifications', [AdminLeadNotificationController::class, 'index'])->name('notifications.index');
        Route::get('notifications/{notification}/open', [AdminLeadNotificationController::class, 'open'])->name('notifications.open');
        Route::post('notifications/{notification}/read', [AdminLeadNotificationController::class, 'markRead'])->name('notifications.read');
        Route::post('notifications/read-all', [AdminLeadNotificationController::class, 'markAllRead'])->name('notifications.read-all');
        Route::delete('notifications', [AdminLeadNotificationController::class, 'clearAll'])->name('notifications.clear');

        Route::get('sources', [AdminLeadSourceController::class, 'index'])->name('sources.index');
        Route::get('ad-sources/{source}', [AdminLeadAdController::class, 'show'])->name('ad-sources.show')->whereUlid('source');
        Route::get('ad-sources/{source}/export', [AdminLeadAdController::class, 'export'])->name('ad-sources.export')->whereUlid('source');
        Route::get('attachments/{attachment}', [AdminLeadAttachmentController::class, 'show'])->name('attachments.show')->whereUlid('attachment');
        Route::get('sent-files/{message}', [AdminLeadMessageController::class, 'attachment'])->name('messages.attachment')->whereUlid('message');
        Route::post('bulk', AdminLeadBulkController::class)->name('bulk');
        Route::get('calling', [AdminLeadCallingController::class, 'index'])->name('calling.index');
        Route::post('calling/backups/{admin}', [AdminLeadCallingController::class, 'toggleBackup'])->name('calling.backups.toggle')->whereNumber('admin');
        Route::delete('calling/phones/{admin}', [AdminLeadCallingController::class, 'disconnectPhone'])->name('calling.phones.disconnect')->whereNumber('admin');
        Route::get('calling-app', [AdminCallingAppPageController::class, 'index'])->name('calling-app.index');
        Route::post('calling-app/connect', [AdminCallingAppPageController::class, 'connect'])->name('calling-app.connect');
        Route::delete('calling-app/device', [AdminCallingAppPageController::class, 'disconnect'])->name('calling-app.disconnect');
        Route::get('calling-app/download', [AdminCallingAppPageController::class, 'download'])->name('calling-app.download');
        Route::post('calling/numbers/{source}/permission-template', [AdminLeadCallingController::class, 'createTemplate'])->name('calling.template')->whereUlid('source');
        Route::post('{lead}/call', [AdminLeadCallController::class, 'call'])->middleware('throttle:lead-call-actions')->name('call')->whereUlid('lead');
        Route::post('{lead}/call-permission/check', [AdminLeadCallController::class, 'checkPermission'])->middleware('throttle:lead-call-actions')->name('call-permission.check')->whereUlid('lead');
        Route::post('{lead}/call-permission/request', [AdminLeadCallController::class, 'requestPermission'])->middleware('throttle:lead-call-actions')->name('call-permission.request')->whereUlid('lead');
        Route::post('{lead}/convert', [AdminLeadController::class, 'convert'])->name('convert')->whereUlid('lead');
        Route::get('calls/active', [AdminLeadCallController::class, 'active'])->name('calls.active');
        Route::post('push-subscription', [AdminLeadCallController::class, 'subscribe'])->name('push.subscribe');
        Route::delete('push-subscription', [AdminLeadCallController::class, 'unsubscribe'])->name('push.unsubscribe');
        Route::get('calling/ringtone', [AdminLeadCallingController::class, 'ringtone'])->name('calling.ringtone.show');
        Route::post('calling/ringtone', [AdminLeadCallingController::class, 'uploadRingtone'])->name('calling.ringtone.upload');
        Route::delete('calling/ringtone', [AdminLeadCallingController::class, 'removeRingtone'])->name('calling.ringtone.remove');
        Route::middleware('throttle:lead-call-actions')->prefix('calls/{call}')->name('calls.')->whereUlid('call')->group(function () {
            Route::post('claim', [AdminLeadCallController::class, 'claim'])->name('claim');
            Route::post('answer', [AdminLeadCallController::class, 'answer'])->name('answer');
            Route::post('accept', [AdminLeadCallController::class, 'accept'])->name('accept');
            Route::post('reject', [AdminLeadCallController::class, 'reject'])->name('reject');
            Route::post('hangup', [AdminLeadCallController::class, 'hangup'])->name('hangup');
            Route::post('outbound-answer', [AdminLeadCallController::class, 'outboundAnswer'])->name('outbound-answer');
            Route::post('outbound-connected', [AdminLeadCallController::class, 'outboundConnected'])->name('outbound-connected');
            Route::post('cancel', [AdminLeadCallController::class, 'cancel'])->name('cancel');
        });
        Route::get('reports', [AdminLeadReportController::class, 'index'])->name('reports.index');
        Route::post('reports/spend', [AdminLeadReportController::class, 'storeCost'])->name('reports.spend.store');
        Route::delete('reports/spend/{cost}', [AdminLeadReportController::class, 'destroyCost'])->name('reports.spend.destroy')->whereUlid('cost');
        Route::get('scoring-rules', [AdminLeadScoringRuleController::class, 'index'])->name('scoring.index');
        Route::post('scoring-rules', [AdminLeadScoringRuleController::class, 'store'])->name('scoring.store');
        Route::put('scoring-rules/{rule}', [AdminLeadScoringRuleController::class, 'update'])->name('scoring.update')->whereUlid('rule');
        Route::post('scoring-rules/{rule}/toggle', [AdminLeadScoringRuleController::class, 'toggle'])->name('scoring.toggle')->whereUlid('rule');
        Route::delete('scoring-rules/{rule}', [AdminLeadScoringRuleController::class, 'destroy'])->name('scoring.destroy')->whereUlid('rule');
        Route::get('imports', [AdminLeadImportController::class, 'index'])->name('imports.index');
        Route::post('imports', [AdminLeadImportController::class, 'store'])->name('imports.store');
        Route::get('imports/sample', [AdminLeadImportController::class, 'sample'])->name('imports.sample');
        Route::get('imports/{import}', [AdminLeadImportController::class, 'show'])->name('imports.show')->whereUlid('import');
        Route::get('tags', [AdminLeadCatalogController::class, 'tags'])->name('catalog.tags');
        Route::post('tags', [AdminLeadCatalogController::class, 'storeTag'])->name('catalog.tags.store');
        Route::put('tags/{tag}', [AdminLeadCatalogController::class, 'updateTag'])->name('catalog.tags.update')->whereUlid('tag');
        Route::delete('tags/{tag}', [AdminLeadCatalogController::class, 'destroyTag'])->name('catalog.tags.destroy')->whereUlid('tag');
        Route::get('custom-fields', [AdminLeadCatalogController::class, 'fields'])->name('catalog.fields');
        Route::post('custom-fields', [AdminLeadCatalogController::class, 'storeField'])->name('catalog.fields.store');
        Route::put('custom-fields/{field}', [AdminLeadCatalogController::class, 'updateField'])->name('catalog.fields.update')->whereUlid('field');
        Route::post('custom-fields/{field}/toggle', [AdminLeadCatalogController::class, 'toggleField'])->name('catalog.fields.toggle')->whereUlid('field');
        Route::delete('custom-fields/{field}', [AdminLeadCatalogController::class, 'destroyField'])->name('catalog.fields.destroy')->whereUlid('field');
        Route::get('templates', [AdminLeadTemplateController::class, 'index'])->name('templates.index');
        Route::post('templates/whatsapp', [AdminLeadTemplateController::class, 'storeWhatsapp'])->name('templates.whatsapp.store');
        Route::put('templates/whatsapp/{template}', [AdminLeadTemplateController::class, 'updateWhatsapp'])->name('templates.whatsapp.update');
        Route::post('templates/whatsapp/{template}/toggle', [AdminLeadTemplateController::class, 'toggleWhatsapp'])->name('templates.whatsapp.toggle');
        Route::delete('templates/whatsapp/{template}', [AdminLeadTemplateController::class, 'destroyWhatsapp'])->name('templates.whatsapp.destroy');
        Route::post('templates/messenger', [AdminLeadTemplateController::class, 'storeMessenger'])->name('templates.messenger.store');
        Route::delete('templates/messenger/{template}', [AdminLeadTemplateController::class, 'destroyMessenger'])->name('templates.messenger.destroy');
        Route::get('export', [AdminLeadController::class, 'export'])->name('export');

        Route::get('/', [AdminLeadController::class, 'index'])->name('index');
        Route::post('/', [AdminLeadController::class, 'store'])->name('store');
        Route::get('{lead}', [AdminLeadController::class, 'show'])->name('show')->whereUlid('lead');
        Route::delete('{lead}', [AdminLeadController::class, 'destroy'])->name('destroy')->whereUlid('lead');
        Route::put('{lead}/status', [AdminLeadController::class, 'updateStatus'])->name('status')->whereUlid('lead');
        Route::put('{lead}/contact', [AdminLeadController::class, 'updateContact'])->name('contact')->whereUlid('lead');
        Route::put('{lead}/company', [AdminLeadController::class, 'updateCompany'])->name('company')->whereUlid('lead');
        Route::put('{lead}/deal', [AdminLeadController::class, 'updateDeal'])->name('deal')->whereUlid('lead');
        Route::put('{lead}/assign', [AdminLeadController::class, 'assign'])->name('assign')->whereUlid('lead');
        Route::post('{lead}/dates', [AdminLeadController::class, 'resolveDate'])->name('dates')->whereUlid('lead');
        Route::post('{lead}/notes', [AdminLeadController::class, 'addNote'])->name('notes')->whereUlid('lead');
        Route::post('{lead}/messages', [AdminLeadMessageController::class, 'send'])->name('messages.send')->whereUlid('lead');
        Route::post('{lead}/messages/template', [AdminLeadMessageController::class, 'sendTemplate'])->name('messages.template')->whereUlid('lead');
        Route::post('{lead}/messages/{message}/resend', [AdminLeadMessageController::class, 'resend'])->name('messages.resend')->whereUlid(['lead', 'message']);
        Route::post('{lead}/messages/{message}/hide', [AdminLeadMessageController::class, 'hide'])->name('messages.hide')->whereUlid(['lead', 'message']);
        Route::delete('{lead}/conversation', [AdminLeadMessageController::class, 'destroyConversation'])->name('conversation.destroy')->whereUlid('lead');
        Route::post('{lead}/tags', [AdminLeadPipelineController::class, 'attachTag'])->name('tags.attach')->whereUlid('lead');
        Route::delete('{lead}/tags/{tag}', [AdminLeadPipelineController::class, 'detachTag'])->name('tags.detach')->whereUlid(['lead', 'tag']);
        Route::post('{lead}/deals', [AdminLeadPipelineController::class, 'saveDeal'])->name('deals.store')->whereUlid('lead');
        Route::put('{lead}/deals/{deal}', [AdminLeadPipelineController::class, 'saveDeal'])->name('deals.update')->whereUlid(['lead', 'deal']);
        Route::post('{lead}/deals/{deal}/status', [AdminLeadPipelineController::class, 'dealStatus'])->name('deals.status')->whereUlid(['lead', 'deal']);
        Route::delete('{lead}/deals/{deal}', [AdminLeadPipelineController::class, 'destroyDeal'])->name('deals.destroy')->whereUlid(['lead', 'deal']);
        Route::post('{lead}/tasks', [AdminLeadPipelineController::class, 'saveTask'])->name('tasks.store')->whereUlid('lead');
        Route::put('{lead}/tasks/{task}', [AdminLeadPipelineController::class, 'saveTask'])->name('tasks.update')->whereUlid(['lead', 'task']);
        Route::post('{lead}/tasks/{task}/status', [AdminLeadPipelineController::class, 'taskStatus'])->name('tasks.status')->whereUlid(['lead', 'task']);
        Route::delete('{lead}/tasks/{task}', [AdminLeadPipelineController::class, 'destroyTask'])->name('tasks.destroy')->whereUlid(['lead', 'task']);
        Route::put('{lead}/custom-fields', [AdminLeadPipelineController::class, 'saveCustomFields'])->name('custom-fields.save')->whereUlid('lead');
        Route::post('{lead}/duplicates/{link}/merge', [AdminLeadDuplicateController::class, 'merge'])->name('duplicates.merge')->whereUlid(['lead', 'link']);
        Route::post('{lead}/score', [AdminLeadScoringRuleController::class, 'rescoreLead'])->name('score.recalculate')->whereUlid('lead');
        Route::post('{lead}/duplicates/{link}/dismiss', [AdminLeadDuplicateController::class, 'dismiss'])->name('duplicates.dismiss')->whereUlid(['lead', 'link']);
        Route::post('{lead}/consents/{type}/{status}', [AdminLeadConsentController::class, 'update'])->name('consents.update')->whereUlid('lead')->whereIn('type', ['privacy', 'marketing'])->whereIn('status', ['granted', 'withdrawn']);
    });

    Route::prefix('lead-settings')->name('lead-settings.')->group(function () {
        Route::post('sources', [AdminLeadSourceSettingsController::class, 'store'])->name('sources.store');
        Route::put('sources/{source}', [AdminLeadSourceSettingsController::class, 'update'])->name('sources.update');
        Route::post('sources/{source}/toggle', [AdminLeadSourceSettingsController::class, 'toggle'])->name('sources.toggle');
        Route::post('sources/{source}/test', [AdminLeadSourceSettingsController::class, 'test'])->name('sources.test');
        Route::get('sources/{source}/permissions', [AdminLeadSourceSettingsController::class, 'permissions'])->name('sources.permissions');
        Route::delete('sources/{source}', [AdminLeadSourceSettingsController::class, 'destroy'])->name('sources.destroy');
        Route::post('sources/{source}/calling/enable', [AdminLeadSourceSettingsController::class, 'callingEnable'])->name('sources.calling.enable');
        Route::post('sources/{source}/calling/disable', [AdminLeadSourceSettingsController::class, 'callingDisable'])->name('sources.calling.disable');
        Route::post('sources/{source}/calling/check', [AdminLeadSourceSettingsController::class, 'callingCheck'])->name('sources.calling.check');

        Route::get('general', [AdminLeadGeneralSettingsController::class, 'edit'])->name('general.edit');
        Route::put('general', [AdminLeadGeneralSettingsController::class, 'update'])->name('general.update');
        Route::post('general/push-keys', [AdminLeadGeneralSettingsController::class, 'generatePushKeys'])->name('general.push-keys');

        Route::get('calling-app', [AdminCallingAppSettingsController::class, 'edit'])->name('calling-app.edit');
        Route::post('calling-app/firebase', [AdminCallingAppSettingsController::class, 'storeFirebase'])->name('calling-app.firebase.store');
        Route::delete('calling-app/firebase', [AdminCallingAppSettingsController::class, 'destroyFirebase'])->name('calling-app.firebase.destroy');
        Route::post('calling-app/staff-app-firebase', [AdminCallingAppSettingsController::class, 'storeStaffAppFirebase'])->name('calling-app.staff-app-firebase.store');
        Route::delete('calling-app/staff-app-firebase', [AdminCallingAppSettingsController::class, 'destroyStaffAppFirebase'])->name('calling-app.staff-app-firebase.destroy');
        Route::post('calling-app/apk', [AdminCallingAppSettingsController::class, 'startApk'])->name('calling-app.apk.start');
        Route::put('calling-app/apk/{upload}/{index}', [AdminCallingAppSettingsController::class, 'chunkApk'])->name('calling-app.apk.chunk')->where('upload', '[0-9a-z]{26}')->whereNumber('index');
        Route::post('calling-app/apk/{upload}/complete', [AdminCallingAppSettingsController::class, 'completeApk'])->name('calling-app.apk.complete')->where('upload', '[0-9a-z]{26}');
        Route::delete('calling-app/apk', [AdminCallingAppSettingsController::class, 'destroyApk'])->name('calling-app.apk.destroy');

        Route::get('statuses', [AdminLeadStatusController::class, 'index'])->name('statuses.index');
        Route::post('statuses', [AdminLeadStatusController::class, 'store'])->name('statuses.store');
        Route::put('statuses/{status}', [AdminLeadStatusController::class, 'update'])->name('statuses.update');
        Route::post('statuses/reorder', [AdminLeadStatusController::class, 'reorder'])->name('statuses.reorder');
        Route::delete('statuses/{status}', [AdminLeadStatusController::class, 'destroy'])->name('statuses.destroy');

        Route::get('currencies', [AdminLeadCurrencyController::class, 'index'])->name('currencies.index');
        Route::post('currencies', [AdminLeadCurrencyController::class, 'store'])->name('currencies.store');
        Route::put('currencies/{currency}', [AdminLeadCurrencyController::class, 'update'])->name('currencies.update');
        Route::delete('currencies/{currency}', [AdminLeadCurrencyController::class, 'destroy'])->name('currencies.destroy');
    });

    // Subscriptions
    Route::get('subscriptions', [AdminSubscriptionController::class, 'index'])->name('subscriptions.index');
    Route::delete('subscriptions/{subscription}', [AdminSubscriptionController::class, 'destroy'])->name('subscriptions.destroy');
    Route::get('subscriptions/offer-email', [AdminSubscriptionController::class, 'offerEmail'])->name('subscriptions.offer-email');
    Route::post('subscriptions/offer-email', [AdminSubscriptionController::class, 'sendOfferEmail'])->name('subscriptions.offer-email.send');
    Route::get('subscriptions/custom-email', [AdminSubscriptionController::class, 'customEmail'])->name('subscriptions.custom-email');
    Route::post('subscriptions/custom-email', [AdminSubscriptionController::class, 'sendCustomEmail'])->name('subscriptions.custom-email.send');

    // Meal Management — internal office lunch program (meal_* tables in the main
    // database). Unrelated to any client-facing workflow.
    Route::prefix('meal-management')->name('meal-management.')->group(function () {
        Route::get('/', [MealManagementController::class, 'index'])->name('index');
        Route::post('/select', [MealManagementController::class, 'select'])->name('select');
        Route::put('/item', [MealManagementController::class, 'updateItem'])->name('item.update');
        Route::put('/settings', [MealManagementController::class, 'updateSettings'])->name('settings.update');
        Route::post('/holidays', [MealManagementController::class, 'storeHoliday'])->name('holidays.store');
        Route::delete('/holidays/{holiday}', [MealManagementController::class, 'destroyHoliday'])->name('holidays.destroy');
        Route::post('/cancellations', [MealManagementController::class, 'storeCancellation'])->name('cancellations.store');
        Route::delete('/cancellations/{cancellation}', [MealManagementController::class, 'destroyCancellation'])->name('cancellations.destroy');
        Route::post('/selections/override', [MealManagementController::class, 'override'])->name('selections.override');
        Route::get('/report/export', [MealReportController::class, 'export'])->name('report.export');
    });
});

// SSLCommerz
Route::middleware('throttle:payment-callback')->group(function () {
    // payViaAjax reads the customer from $request->user(), unlike SSLCommerz's
    // stock example (which builds cus_* fields straight from the POST body) —
    // so, unlike the gateway callbacks below, it needs an authenticated user.
    Route::post('/pay-via-ajax', [SslCommerzPaymentController::class, 'payViaAjax'])->middleware('auth');
    Route::post('/success', [SslCommerzPaymentController::class, 'success']);
    Route::post('/fail', [SslCommerzPaymentController::class, 'fail']);
    Route::post('/cancel', [SslCommerzPaymentController::class, 'cancel']);
    Route::post('/ipn', [SslCommerzPaymentController::class, 'ipn']);

    // Invoice payments use their own callbacks and controller, never the shop's.
    Route::prefix('invoice-pay')->name('invoice-pay.')->group(function () {
        Route::post('/success', [InvoicePaymentController::class, 'success'])->name('success');
        Route::post('/fail', [InvoicePaymentController::class, 'fail'])->name('fail');
        Route::post('/cancel', [InvoicePaymentController::class, 'cancel'])->name('cancel');
        Route::post('/ipn', [InvoicePaymentController::class, 'ipn'])->name('ipn');
    });
});

// Browser-sent CSP violation reports — see app/Http/Middleware/SecurityHeaders.php.
Route::post('/csp-report', [CspReportController::class, 'store'])->name('csp.report')->middleware('throttle:30,1');

// Spatie Health's dashboard — package doesn't auto-register this route
// (unlike Pulse), only its own secret-token-gated JSON endpoint for external
// monitors. Gated to the mother admin only via the viewHealth gate
// (AppServiceProvider) — must stay above the /{slug} wildcard below.
Route::get('/health', HealthCheckResultsController::class)->middleware(['admin.session', 'can:viewHealth'])->name('health');

// CMS-managed service pages (e.g. /video-editing). Single-segment wildcard —
// Laravel matches routes in registration order across the *entire* file, not
// just within one group, so this MUST stay the very last route defined in
// this file, after the admin route block too — otherwise it silently
// shadows any literal route registered below it (this previously broke
// plain `/admin` once, since "admin" satisfies the slug pattern just as
// well as a real service slug). ServiceController::show() 404s any unknown
// or inactive slug via an explicit is_active-scoped lookup.
Route::middleware(RedirectAdminToPanel::class)->group(function () {
    Route::get('/old-web/{slug}', [ServiceController::class, 'show'])
        ->where('slug', '[a-z0-9-]+')
        ->name('services.show');

    // the service pages' old address (for example /video-editing) leads to /old-web/video-editing
    Route::get('/{slug}', [ServiceController::class, 'legacy'])
        ->where('slug', '[a-z0-9-]+');
});

// Android Digital Asset Links for the calling app (lets Chrome on a phone
// see that the app is installed).
Route::get('.well-known/assetlinks.json', function () {
    $package = (string) config('calling.calling_app.android_package');
    $fingerprints = (array) config('calling.calling_app.android_sha256_fingerprints');

    return response()->json($package === '' || $fingerprints === [] ? [] : [[
        'relation' => ['delegate_permission/common.handle_all_urls'],
        'target' => ['namespace' => 'android_app', 'package_name' => $package, 'sha256_cert_fingerprints' => array_values($fingerprints)],
    ]], 200, [], JSON_UNESCAPED_SLASHES)->header('Cache-Control', 'public, max-age=3600');
})->name('calling-app.asset-links');
