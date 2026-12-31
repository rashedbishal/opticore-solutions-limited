<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use App\Models\Category;
use App\Models\Employee;
use App\Models\SiteSetting;
use App\Models\StaffNotice;
use App\Support\AdminSections;
use App\Support\AgencySettings;
use App\Support\Clients\ClientFeatures;
use App\Support\EmergencyControls;
use App\Support\Orders\OrderRequests;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Routes excluded from SSR: authenticated/transactional areas (admin
     * panel, dashboard, checkout, offers, customer chat) that are behind
     * auth and haven't been audited for server-render safety (live chat
     * state, payment widgets, etc.). Public marketing pages stay SSR'd.
     *
     * @var array<int, string>
     */
    protected $withoutSsr = [
        'two-factor/*',
        'screen/*',
        'admin',
        'admin/*',
        'staff',
        'staff/*',
        'dashboard',
        'profile',
        'checkout',
        'checkout/*',
        'gpay/*',
        'offer/*',
        'orders/*',
        // the client portal's other pages (signed-in only, nothing for a search engine): they use the portal's glass
        // layout, which reads the window while rendering, so rendering them on the server only ever failed
        'invoices',
        'invoices/*',
        'meetings',
        'quotations',
        'quotations/*',
        'order-drafts',
        'order-drafts/*',
        'order-requests',
        'order-requests/*',
        // the client's project room: its chat panel reads the browser's address while rendering, which crashed server rendering
        'projects',
        'projects/*',
        // sizes itself from the window, so there is nothing to render on the server
        'services',
        'services/*',
    ];

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            // The screen is locked: the page is shown with the lock card over it (the server still refuses every action).
            'screenLocked' => fn (): bool => ($id = $request->user('admin')?->getKey()) !== null && $request->session()->get('screen_locked') === $id,
            'screenLockMinutes' => fn (): int => (int) ($request->user('admin')?->getAttribute('screen_lock_minutes') ?? 0),
            // Whose call channel the portal listens on. Not set while viewing as someone else.
            'staffAdminId' => fn (): ?int => $request->is('staff', 'staff/*') && ! $request->attributes->has('viewing_as') ? $request->user('admin')?->getKey() : null,
            'viewingAs' => fn (): ?string => $request->attributes->get('viewing_as'),
            'staffUnread' => fn (): int => $request->is('staff', 'staff/*') && $request->user('admin')
                ? StaffNotice::query()->where('admin_id', $request->user('admin')->getKey())->whereNull('read_at')->count()
                : 0,
            'supportHours' => fn (): string => sprintf('%02d:00 to %02d:00 (Dhaka time)', AgencySettings::int('support.hours_from'), AgencySettings::int('support.hours_to')),
            // Whether a counselor is online right now (COM-08); worked out at most once a minute.
            'counselorOnline' => fn (): ?bool => $request->user() === null ? null : Cache::remember('counselor-online', 60, function (): bool {
                $ids = app(OrderRequests::class)->counselors()->pluck('id');

                return Employee::query()->whereIn('admin_id', $ids)->get()->contains(fn (Employee $e): bool => $e->presence() === 'online');
            }),
            // True when this client's company has "Remove Ads" switched on (CLI-20).
            'hidePromotions' => fn (): bool => ClientFeatures::off($request->user('web')?->company_id, 'promotions'),
            // The portal features switched off for this client's company (CLI-B02): their menu entries are left out.
            'disabledFeatures' => fn (): array => ($companyId = $request->user('web')?->company_id) === null ? [] : ClientFeatures::disabled($companyId),
            'clientChatOff' => fn (): bool => EmergencyControls::on(EmergencyControls::CLIENT_CHAT_OFF),
            'name' => config('app.name'),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'invoice' => fn () => $request->session()->get('invoice'),
                // pull(), not get(): this is meant to be shown exactly once. Relying
                // on Laravel's implicit two-request flash aging instead would leave
                // it resurfaceable by anything that reflashes/keeps session data.
                'payment_success' => fn () => $request->session()->pull('payment_success'),
                'payment_error' => fn () => $request->session()->get('payment_error'),
                'checkout_url' => fn () => $request->session()->get('checkout_url'),
                'subscription' => fn () => $request->session()->get('subscription'),
            ],
            'auth' => [
                'user' => $request->user(),
            ],
            'canSelfDelete' => fn (): bool => $request->is('profile') ? AgencySettings::int('clients.self_delete') === 1 : true,
            // Sections (and their usable modules) for the logged-in admin; drives
            // the grouped CMS sidebar. Null everywhere else.
            'adminSections' => function () {
                $admin = auth('admin')->user();

                return $admin instanceof Admin ? AdminSections::forAdmin($admin) : null;
            },
            // Section whose modules the CMS sidebar shows (null on the cards page
            // and non-admin pages).
            'activeSection' => fn () => auth('admin')->user() instanceof Admin
                ? AdminSections::sectionForRoute(
                    $request->route()?->getName(),
                    $request->route('section'),
                )
                : null,
            // Which frame the shared security screens (devices, two-step, recycle bin...) sit in:
            // the admin sidebar for people who can use the CMS, the employee portal for the rest.
            'cmsFrame' => function () {
                $admin = auth('admin')->user();

                if (! $admin instanceof Admin) {
                    return null;
                }

                return AdminSections::forAdmin($admin) !== [] ? 'admin' : 'staff';
            },
            'categories' => fn () => Category::configShape(),
            'footerServices' => fn () => Category::servicePageLinks(),
            'siteSettings' => fn () => SiteSetting::current()->toPublicArray(),
        ];
    }
}
