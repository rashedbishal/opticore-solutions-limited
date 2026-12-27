<?php

namespace App\Support;

/**
 * Canonical, ordered registry of CMS sidebar sections that can be granted
 * individually to regular admins. "dashboard" is intentionally excluded —
 * every admin always sees it regardless of their permissions.
 *
 * Each `key` MUST match:
 *   - the segment immediately following `admin.` in that section's route
 *     names (e.g. route `admin.portfolios.index` -> key `portfolios`)
 *   - the `key` on the matching NAV_ITEMS entry in AdminLayout.tsx
 *
 * This registry is the single source of truth for: store/update validation
 * rules, the permission checkbox UI (passed as an Inertia prop), and the
 * permission middleware's key whitelist.
 */
class AdminPermissions
{
    /**
     * @return array<int, array{key: string, label: string}>
     */
    public static function all(): array
    {
        return [
            ['key' => 'customer-conversations', 'label' => 'Customer Support'],
            ['key' => 'portfolios', 'label' => 'Portfolios'],
            ['key' => 'categories', 'label' => 'Categories'],
            ['key' => 'services', 'label' => 'Services'],
            ['key' => 'order-requests', 'label' => 'Order Requests'],
            ['key' => 'sub-categories', 'label' => 'Sub Categories'],
            ['key' => 'blogs', 'label' => 'Blogs'],
            ['key' => 'faqs', 'label' => 'FAQs'],
            ['key' => 'job-listings', 'label' => 'Job Listings'],
            ['key' => 'job-applications', 'label' => 'Job Applications'],
            ['key' => 'chats', 'label' => 'Chat Archive'],
            ['key' => 'contacts', 'label' => 'Contacts'],
            ['key' => 'brands', 'label' => 'Brands'],
            ['key' => 'home-videos', 'label' => 'Home videos'],
            ['key' => 'users', 'label' => 'Admins'],
            ['key' => 'employees', 'label' => 'Employees'],
            ['key' => 'projects', 'label' => 'Projects'],
            ['key' => 'attendance', 'label' => 'Attendance'],
            ['key' => 'evaluations', 'label' => 'Evaluations'],
            ['key' => 'payroll', 'label' => 'Payroll'],
            ['key' => 'expenses', 'label' => 'Expenses'],
            ['key' => 'accounting', 'label' => 'Accounting'],
            ['key' => 'agency-overview', 'label' => 'Agency overview'],
            ['key' => 'ai-assistant', 'label' => 'AI assistant'],
            ['key' => 'automation', 'label' => 'Automation rules'],
            ['key' => 'announcements', 'label' => 'Announcements'],
            ['key' => 'clients', 'label' => 'Clients'],
            ['key' => 'companies', 'label' => 'Client companies'],
            ['key' => 'tasks', 'label' => 'Client Workflow (older)'],
            ['key' => 'client-reviews', 'label' => 'Review Control'],
            ['key' => 'testimonials', 'label' => 'Testimonials'],
            ['key' => 'orders', 'label' => 'Website orders (older)'],
            ['key' => 'transactions', 'label' => 'Website payments'],
            ['key' => 'invoices', 'label' => 'Invoices'],
            ['key' => 'configuration', 'label' => 'Configuration'],
            ['key' => 'website-settings', 'label' => 'Website settings'],
            ['key' => 'subscriptions', 'label' => 'Subscriptions'],
            ['key' => 'meal-management', 'label' => 'Meal Management'],
        ];
    }

    /**
     * Permissions whose reach is part of their name (PRM-05): "approve leave: own team" and "approve leave:
     * everyone" are two separate permissions, so a role holds exactly the scope it should. The part after the
     * last dot is the scope: `team` or `all`.
     *
     * @return array<int, array{key: string, label: string, group: string}>
     */
    public static function scoped(): array
    {
        return [
            ['key' => 'leave.approve.team', 'label' => 'Approve leave: own team', 'group' => 'Leave'],
            ['key' => 'leave.approve.all', 'label' => 'Approve leave: everyone', 'group' => 'Leave'],
            ['key' => 'attendance.view.team', 'label' => 'See attendance: own team', 'group' => 'Attendance'],
            ['key' => 'attendance.view.all', 'label' => 'See attendance: everyone', 'group' => 'Attendance'],
            ['key' => 'evaluations.view.team', 'label' => 'See evaluations: own team', 'group' => 'Evaluations'],
            ['key' => 'evaluations.view.all', 'label' => 'See evaluations: everyone', 'group' => 'Evaluations'],
            ['key' => 'expenses.approve.team', 'label' => 'Approve expenses: own team', 'group' => 'Expenses'],
            ['key' => 'expenses.approve.all', 'label' => 'Approve expenses: everyone', 'group' => 'Expenses'],
            // The Employees permission covers records, letters and documents; these two are held apart so they can be given separately.
            ['key' => 'employees.accounts', 'label' => 'Employee accounts: create, suspend, switch back on', 'group' => 'Employees'],
            ['key' => 'employees.discipline', 'label' => 'Warnings and leaving the company', 'group' => 'Employees'],
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function scopedKeys(): array
    {
        return array_column(self::scoped(), 'key');
    }

    /**
     * Every permission that can be put in a role or given to a person: the module keys and the scoped ones.
     *
     * @return array<int, string>
     */
    public static function grantableKeys(): array
    {
        return array_merge(self::keys(), self::scopedKeys());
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
}
