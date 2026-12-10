<?php

namespace App\Support\Management;

use App\Models\Admin;
use App\Models\Contact;
use App\Models\JobApplication;
use App\Models\PayrollRun;
use App\Models\Subscription;
use App\Support\AdminSections;

/**
 * The few numbers shown at the top of each section page (SA-23). A figure is
 * shown only to someone who may open the module it comes from.
 */
class SectionFigures
{
    /** Overview::figures labels, by the module each belongs to. */
    private const FROM_OVERVIEW = [
        'New order requests' => 'order-requests',
        'Unfinished projects' => 'projects',
        'Late tasks' => 'projects',
        'Clients owe' => 'invoices',
        'Overdue invoices' => 'invoices',
        'Owed to vendors (BDT)' => 'expenses',
        'Expenses to pay back' => 'expenses',
        'Signed in today' => 'attendance',
        'On leave today' => 'attendance',
    ];

    public function __construct(private readonly Overview $overview) {}

    /**
     * @return array<int, array{label: string, value: string, url: string}>
     */
    public function for(Admin $admin, string $section): array
    {
        $mine = fn (string $module): bool => AdminSections::sectionOf($module) === $section && AdminSections::canUseModule($admin, $module);
        $rows = [];

        if (collect(self::FROM_OVERVIEW)->contains($mine(...))) {
            $rows = array_values(array_filter($this->overview->figures(), fn (array $f): bool => $mine(self::FROM_OVERVIEW[$f['label']] ?? '')));
        }

        $add = function (string $module, string $label, callable $value, string $url) use (&$rows, $mine): void {
            if ($mine($module)) {
                $rows[] = ['label' => $label, 'value' => (string) $value(), 'url' => $url];
            }
        };

        $lastMonth = now('Asia/Dhaka')->subMonthNoOverflow()->format('Y-m');
        $add('payroll', "Payroll {$lastMonth}", fn (): string => str_replace('_', ' ', (string) (PayrollRun::query()->where('period', $lastMonth)->value('status') ?? 'not started')), '/admin/payroll');
        $add('job-applications', 'Job applications, 30 days', fn (): int => JobApplication::query()->where('created_at', '>=', now()->subDays(30))->count(), '/admin/job-applications');
        $add('contacts', 'Contact messages, 7 days', fn (): int => Contact::query()->where('created_at', '>=', now()->subDays(7))->count(), '/admin/contacts');
        $add('subscriptions', 'Newsletter subscribers', fn (): int => Subscription::query()->count(), '/admin/subscriptions');
        $add('users', 'Admin accounts in use', fn (): int => Admin::query()->whereNull('disabled_at')->count(), '/admin/users');

        return $rows;
    }
}
