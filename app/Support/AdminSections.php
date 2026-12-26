<?php

namespace App\Support;

use App\Models\Admin;

/**
 * Registry of the CMS sections (the blueprint's seven navigation groups plus the Website section,
 * decision SA-21) and which module belongs to which. It only GROUPS modules: module access is still
 * decided by AdminPermissions keys, the lead role and the mother-admin
 * gates, exactly as before.
 *
 * Module `key` is one of:
 *   - an AdminPermissions key (must stay in sync with AdminPermissions::all())
 *   - 'dashboard'  always allowed for every admin
 *   - 'leads'      allowed by lead role, never by a permission key
 *   - a mother-admin-only item ('storage-cleanup', 'application-log', 'pulse', 'health', 'horizon')
 *
 * `planned` lists modules from the plan that are not built yet; they are
 * only displayed (greyed out) and grant nothing.
 */
class AdminSections
{
    public const OVERVIEW = 'overview';

    public const PEOPLE = 'people-structure';

    public const PRODUCTION = 'production';

    public const GOVERNANCE = 'governance';

    public const COMMUNICATION = 'communication';

    public const WEBSITE = 'website';

    public const OPERATIONS = 'operations-control';

    public const INTELLIGENCE = 'intelligence';

    /** Module keys that only the mother admin may see, whatever their permissions. */
    public const MOTHER_ONLY_KEYS = ['emergency', 'roles', 'storage-cleanup', 'application-log', 'pulse', 'health', 'horizon'];

    /** Mother-admin-only modules that are separate non-Inertia pages. */
    public const EXTERNAL_KEYS = ['pulse', 'health', 'horizon'];

    /**
     * @return array<int, array{key: string, label: string, role: string, description: string, modules: array<int, array{key: string, label: string, href: string}>, planned: array<int, array{code: string, label: string}>}>
     */
    public static function all(): array
    {
        return [
            [
                'key' => self::OVERVIEW,
                'label' => 'Overview',
                'role' => 'Overview role',
                'description' => 'The dashboard and the whole agency at a glance.',
                'modules' => [
                    ['key' => 'dashboard', 'label' => 'Dashboard', 'href' => '/admin/dashboard'],
                    ['key' => 'agency-overview', 'label' => 'Agency overview', 'href' => '/admin/agency-overview'],
                ],
                'planned' => [],
            ],
            [
                'key' => self::PEOPLE,
                'label' => 'People & structure',
                'role' => 'People & structure role',
                'description' => 'Staff, attendance, pay, hiring and meals.',
                'modules' => [
                    ['key' => 'employees', 'label' => 'Employees', 'href' => '/admin/employees'],
                    ['key' => 'attendance', 'label' => 'Attendance', 'href' => '/admin/attendance'],
                    ['key' => 'evaluations', 'label' => 'Evaluations', 'href' => '/admin/evaluations'],
                    ['key' => 'payroll', 'label' => 'Payroll', 'href' => '/admin/payroll'],
                    ['key' => 'job-listings', 'label' => 'Job Listings', 'href' => '/admin/job-listings'],
                    ['key' => 'job-applications', 'label' => 'Job Applications', 'href' => '/admin/job-applications'],
                    ['key' => 'meal-management', 'label' => 'Meal Management', 'href' => '/admin/meal-management'],
                ],
                'planned' => [],
            ],
            [
                'key' => self::PRODUCTION,
                'label' => 'Production',
                'role' => 'Production role',
                'description' => 'Clients, orders and projects.',
                'modules' => [
                    ['key' => 'clients', 'label' => 'Clients', 'href' => '/admin/clients'],
                    ['key' => 'companies', 'label' => 'Client companies', 'href' => '/admin/companies'],
                    ['key' => 'order-requests', 'label' => 'Order Requests', 'href' => '/admin/order-requests'],
                    ['key' => 'orders', 'label' => 'Website orders (older)', 'href' => '/admin/orders'],
                    ['key' => 'projects', 'label' => 'Projects', 'href' => '/admin/projects'],
                    ['key' => 'tasks', 'label' => 'Client Workflow (older)', 'href' => '/admin/tasks'],
                ],
                'planned' => [],
            ],
            [
                'key' => self::GOVERNANCE,
                'label' => 'Governance',
                'role' => 'Governance role',
                'description' => 'Admin accounts, settings, emergency controls and system health.',
                'modules' => [
                    ['key' => 'users', 'label' => 'Admins', 'href' => '/admin/users'],
                    ['key' => 'roles', 'label' => 'Roles', 'href' => '/admin/roles'],
                    ['key' => 'configuration', 'label' => 'Configuration', 'href' => '/admin/configuration'],
                    ['key' => 'emergency', 'label' => 'Emergency controls', 'href' => '/admin/emergency'],
                    ['key' => 'storage-cleanup', 'label' => 'Storage clean-up', 'href' => '/admin/storage-cleanup'],
                    ['key' => 'application-log', 'label' => 'Application Log', 'href' => '/admin/application-log'],
                    ['key' => 'pulse', 'label' => 'Pulse', 'href' => '/pulse'],
                    ['key' => 'health', 'label' => 'Health', 'href' => '/health'],
                    ['key' => 'horizon', 'label' => 'Horizon', 'href' => '/horizon'],
                ],
                'planned' => [],
            ],
            [
                'key' => self::COMMUNICATION,
                'label' => 'Communication',
                'role' => 'Communication role',
                'description' => 'Leads, client messages and announcements.',
                'modules' => [
                    ['key' => 'customer-conversations', 'label' => 'Customer Support', 'href' => '/admin/customer-conversations'],
                    ['key' => 'leads', 'label' => 'Leads', 'href' => '/admin/leads'],
                    ['key' => 'contacts', 'label' => 'Contacts', 'href' => '/admin/contacts'],
                    ['key' => 'chats', 'label' => 'Chat Archive', 'href' => '/admin/chats'],
                    ['key' => 'announcements', 'label' => 'Announcements', 'href' => '/admin/announcements'],
                    ['key' => 'subscriptions', 'label' => 'Subscriptions', 'href' => '/admin/subscriptions'],
                ],
                'planned' => [],
            ],
            [
                'key' => self::WEBSITE,
                'label' => 'Website',
                'role' => 'Website role',
                'description' => 'Everything visitors see on the public website: blog, services, portfolio, FAQs, brands, reviews and contact details.',
                'modules' => [
                    ['key' => 'blogs', 'label' => 'Blogs', 'href' => '/admin/blogs'],
                    ['key' => 'faqs', 'label' => 'FAQs', 'href' => '/admin/faqs'],
                    ['key' => 'brands', 'label' => 'Brands', 'href' => '/admin/brands'],
                    ['key' => 'home-videos', 'label' => 'Home videos', 'href' => '/admin/home-videos'],
                    ['key' => 'testimonials', 'label' => 'Testimonials', 'href' => '/admin/testimonials'],
                    ['key' => 'client-reviews', 'label' => 'Review Control', 'href' => '/admin/client-reviews'],
                    ['key' => 'services', 'label' => 'Services', 'href' => '/admin/services'],
                    ['key' => 'categories', 'label' => 'Categories', 'href' => '/admin/categories'],
                    ['key' => 'sub-categories', 'label' => 'Sub Categories', 'href' => '/admin/sub-categories'],
                    ['key' => 'portfolios', 'label' => 'Portfolios', 'href' => '/admin/portfolios'],
                    ['key' => 'website-settings', 'label' => 'Website settings', 'href' => '/admin/website-settings'],
                ],
                'planned' => [],
            ],
            [
                'key' => self::OPERATIONS,
                'label' => 'Operations control',
                'role' => 'Operations control role',
                'description' => 'Invoices, transactions, expenses and the books.',
                'modules' => [
                    ['key' => 'invoices', 'label' => 'Invoices', 'href' => '/admin/invoices'],
                    ['key' => 'transactions', 'label' => 'Website payments', 'href' => '/admin/transactions'],
                    ['key' => 'expenses', 'label' => 'Expenses', 'href' => '/admin/expenses'],
                    ['key' => 'accounting', 'label' => 'Accounting', 'href' => '/admin/accounting'],
                ],
                'planned' => [],
            ],
            [
                'key' => self::INTELLIGENCE,
                'label' => 'Intelligence',
                'role' => 'Intelligence role',
                'description' => 'The AI assistant and automation rules.',
                'modules' => [
                    ['key' => 'ai-assistant', 'label' => 'AI assistant', 'href' => '/admin/ai-assistant'],
                    ['key' => 'automation', 'label' => 'Automation rules', 'href' => '/admin/automation'],
                ],
                'planned' => [],
            ],
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function keys(): array
    {
        return array_column(self::all(), 'key');
    }

    public static function isValidKey(string $key): bool
    {
        return in_array($key, self::keys(), true);
    }

    /**
     * Section key a module belongs to, or null if it is in none.
     */
    public static function sectionOf(string $moduleKey): ?string
    {
        foreach (self::all() as $section) {
            foreach ($section['modules'] as $module) {
                if ($module['key'] === $moduleKey) {
                    return $section['key'];
                }
            }
        }

        return null;
    }

    /**
     * Section the current admin route belongs to, used to show only that
     * section's modules in the sidebar. Derived from the route name
     * (`admin.<module>.*`), so it is stateless and survives refresh and direct
     * links. `admin.sections.show` uses its own `{section}` parameter; the
     * landing cards (`admin.home`) and non-module routes return null.
     */
    public static function sectionForRoute(?string $routeName, ?string $sectionParam = null): ?string
    {
        if ($routeName === null || ! str_starts_with($routeName, 'admin.')) {
            return null;
        }

        $segment = explode('.', $routeName)[1] ?? '';

        if ($segment === 'sections') {
            return $sectionParam !== null && self::isValidKey($sectionParam) ? $sectionParam : null;
        }

        // Lead set-up pages belong to the Leads module.
        if ($segment === 'lead-settings') {
            $segment = 'leads';
        }

        return self::sectionOf($segment);
    }

    /**
     * Whether this admin may use the given module right now. Mirrors the
     * existing gates: dashboard for everyone, leads by lead role,
     * mother-only items by mother admin, everything else by permission key.
     */
    public static function canUseModule(Admin $admin, string $moduleKey): bool
    {
        if (ModuleFlags::off($moduleKey)) {
            return false;
        }

        if ($moduleKey === 'dashboard') {
            return true;
        }

        if ($moduleKey === 'leads') {
            return $admin->canUseLeads();
        }

        if (in_array($moduleKey, self::MOTHER_ONLY_KEYS, true)) {
            return $admin->isMotherAdmin();
        }

        return $admin->canAccess($moduleKey);
    }

    /**
     * Sections this admin may enter. The mother admin and full-access admins
     * get every section; anyone else gets the roles stored on their account plus
     * the section of every module they already hold (so accounts created
     * before section roles existed keep working with no data migration).
     *
     * @return array<int, string>
     */
    public static function rolesFor(Admin $admin): array
    {
        if ($admin->is_super_admin || $admin->full_access) {
            return self::keys();
        }

        // Unknown values are dropped by the final filter against keys().
        $roles = $admin->section_roles ?? [];

        foreach ($admin->module_permissions ?? [] as $permission) {
            $section = self::sectionOf((string) $permission);

            if ($section !== null) {
                $roles[] = $section;
            }
        }

        if ($admin->canUseLeads()) {
            $roles[] = self::sectionOf('leads');
        }

        $roles = array_values(array_filter(
            self::keys(),
            fn (string $key): bool => in_array($key, $roles, true),
        ));

        // The dashboard lives in Overview, so anyone with some CMS section sees it too.
        if ($roles !== [] && ! in_array(self::OVERVIEW, $roles, true)) {
            array_unshift($roles, self::OVERVIEW);
        }

        return $roles;
    }

    /**
     * The sections this admin may enter, each with only the modules they may
     * use. Shared with every admin page (sidebar) and used by the home cards
     * and section pages.
     *
     * @return array<int, array{key: string, label: string, role: string, description: string, modules: array<int, array{key: string, label: string, href: string, external: bool}>, planned: array<int, array{code: string, label: string}>}>
     */
    public static function forAdmin(Admin $admin): array
    {
        $roles = self::rolesFor($admin);
        $sections = [];

        foreach (self::all() as $section) {
            if (! in_array($section['key'], $roles, true)) {
                continue;
            }

            $modules = [];

            foreach ($section['modules'] as $module) {
                if (self::canUseModule($admin, $module['key'])) {
                    $modules[] = [
                        ...$module,
                        'external' => in_array($module['key'], self::EXTERNAL_KEYS, true),
                    ];
                }
            }

            $sections[] = [...$section, 'modules' => $modules];
        }

        return $sections;
    }

    /**
     * Section keys with the AdminPermissions module keys inside each, for the
     * admin create/edit form (mother-admin-only items and dashboard/leads are
     * not grantable here, so they are left out).
     *
     * @return array<int, array{key: string, label: string, role: string, description: string, modules: array<int, array{key: string, label: string}>}>
     */
    public static function grantableOptions(): array
    {
        $grantable = AdminPermissions::keys();

        return array_map(function (array $section) use ($grantable): array {
            $modules = array_values(array_filter(
                $section['modules'],
                fn (array $module): bool => in_array($module['key'], $grantable, true),
            ));

            return [
                'key' => $section['key'],
                'label' => $section['label'],
                'role' => $section['role'],
                'description' => $section['description'],
                'modules' => array_map(
                    fn (array $module): array => ['key' => $module['key'], 'label' => $module['label']],
                    $modules,
                ),
            ];
        }, self::all());
    }
}
