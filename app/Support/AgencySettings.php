<?php

namespace App\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Numbers a Super Admin can change on the settings screen. Each has a default
 * in config/*.php; a saved value overrides it.
 */
class AgencySettings
{
    /**
     * key => [config path, label, min, max, group]
     *
     * @var array<string, array{0: string, 1: string, 2: int, 3: int, 4: string}>
     */
    public const FIELDS = [
        'orders.multi_service' => ['orders.multi_service', 'Let clients put several services in one order (1 = yes, 0 = no)', 0, 1, 'Ordering'],
        'projects.alerts.due_soon_days' => ['projects.alerts.due_soon_days', 'Remind assignees this many days before a task is due', 0, 30, 'Project alerts'],
        'projects.alerts.overdue_escalate_after_days' => ['projects.alerts.overdue_escalate_after_days', 'Tell the project manager and Super Admins when a task is still late after (days)', 0, 60, 'Project alerts'],
        'projects.alerts.due_soon_days_high' => ['projects.alerts.due_soon_days_high', 'Remind assignees of HIGH priority tasks this many days before they are due', 0, 30, 'Project alerts'],
        'projects.alerts.due_soon_days_critical' => ['projects.alerts.due_soon_days_critical', 'Remind assignees of CRITICAL priority tasks this many days before they are due', 0, 30, 'Project alerts'],
        'projects.alerts.overdue_escalate_after_days_high' => ['projects.alerts.overdue_escalate_after_days_high', 'Tell the project manager and Super Admins when a HIGH priority task is still late after (days)', 0, 60, 'Project alerts'],
        'projects.alerts.overdue_escalate_after_days_critical' => ['projects.alerts.overdue_escalate_after_days_critical', 'Tell the project manager and Super Admins when a CRITICAL priority task is still late after (days)', 0, 60, 'Project alerts'],
        'projects.alerts.approval_reminder_days' => ['projects.alerts.approval_reminder_days', 'Nudge a Team Leader after a sub-project waits (days)', 0, 60, 'Project alerts'],
        'projects.alerts.approval_escalate_days' => ['projects.alerts.approval_escalate_days', 'Tell the Super Admins after a sub-project waits (days)', 0, 90, 'Project alerts'],
        'staff.weekly_capacity_hours' => ['projects.weekly_capacity_hours', 'Usual hours of work a person can take on in a week', 1, 80, 'Project managers'],
        'projects.client_reminder_days' => ['projects.client_reminder_days', 'Remind a client who has not replied every (days)', 1, 30, 'Project alerts'],
        'leave.optional_holidays' => ['leave.optional_holidays', 'Optional holidays each person may take in a year', 0, 30, 'Leave'],
        'accounting.require_signoff' => ['accounting.require_signoff', 'Only close a year once the accountant has signed off the chart of accounts and the statements: 1 = yes, 0 = no', 0, 1, 'Accounting'],
        'invoicing.use_mushak' => ['invoicing.use_mushak', 'Print invoices in the government (Mushak 6.3) layout: 1 = yes, 0 = no', 0, 1, 'Invoices'],
        'privacy.hide_birth' => ['privacy.hide_birth', 'Show date of birth only to Super Admins: 1 = yes, 0 = HR too', 0, 1, 'Privacy'],
        'privacy.hide_home' => ['privacy.hide_home', 'Show phone and home addresses only to Super Admins: 1 = yes, 0 = HR too', 0, 1, 'Privacy'],
        'privacy.hide_personal' => ['privacy.hide_personal', 'Show personal email and emergency contact only to Super Admins: 1 = yes, 0 = HR too', 0, 1, 'Privacy'],
        'attendance.off_day_pay_percent' => ['attendance.off_day_pay_percent', 'Pay for a day worked on an off day or holiday, as a share of a normal day (0 = recorded only, 100 = a full extra day)', 0, 300, 'Attendance'],
        'workflow.retired' => ['projects.workflow_retired', 'Stop creating Client Workflow tasks for website purchases (the order and project are made instead): 1 = stop, 0 = keep both', 0, 1, 'Orders'],
        'projects.pm_capacity' => ['projects.pm_capacity', 'Warn when a project manager has this many unfinished projects', 1, 100, 'Project managers'],
        'finance.receipt_required_over' => ['finance.receipt_required_over', 'An expense needs a receipt above this amount (BDT)', 0, 10000000, 'Expenses'],
        'ai.monthly_reply_cap' => ['ai.monthly_reply_cap', 'Most AI replies in one month', 0, 100000, 'AI assistant'],
        'support.hours_from' => ['support.hours_from', 'Human support starts at (hour, 0 to 23)', 0, 23, 'Client support'],
        'support.hours_to' => ['support.hours_to', 'Human support ends at (hour, 1 to 24)', 1, 24, 'Client support'],
        'clients.self_delete' => ['support.client_self_delete', 'Clients may delete their own account (1 = yes, 0 = they must ask staff)', 0, 1, 'Client support'],
        'invoicing.credit_approval_over' => ['invoicing.credit_approval_over', 'A credit note above this amount needs a Super Admin', 0, 100000000, 'Expenses'],
        'finance.year_starts_month' => ['finance.year_starts_month', 'Month the financial year starts in (1 = January, 7 = July)', 1, 12, 'Expenses'],
        'performance.appeal_window_days' => ['performance.appeal_window_days', 'Days an employee has to appeal a published evaluation', 1, 90, 'Evaluations'],
    ];

    /**
     * Settings about other people's private details and about money controls: the `configuration` permission
     * alone shows them, only a Super Admin changes them.
     */
    public const SUPER_ADMIN_ONLY = [
        'privacy.hide_birth', 'privacy.hide_home', 'privacy.hide_personal',
        'invoicing.credit_approval_over', 'finance.receipt_required_over', 'finance.year_starts_month',
        'accounting.require_signoff', 'attendance.off_day_pay_percent',
    ];

    public static function int(string $key): int
    {
        $stored = self::all()[$key] ?? null;

        return $stored !== null ? (int) $stored : (int) config(self::FIELDS[$key][0]);
    }

    /**
     * @return array<string, string>
     */
    public static function all(): array
    {
        return Cache::rememberForever('agency_settings', fn (): array => DB::table('agency_settings')->pluck('value', 'key')->all());
    }

    public static function set(string $key, int $value, ?string $reason = null): void
    {
        self::setText($key, (string) $value, $reason);
    }

    public static function setText(string $key, string $value, ?string $reason = null): void
    {
        $old = DB::table('agency_settings')->where('key', $key)->value('value');

        DB::table('agency_settings')->updateOrInsert(['key' => $key], ['value' => $value, 'created_at' => now(), 'updated_at' => now()]);
        Cache::forget('agency_settings');

        // Only a real change is written down, with who made it (ARC-18).
        $default = config(self::FIELDS[$key][0] ?? $key);
        // (a switch's default is true/false in the config, but is stored as 1/0)
        $defaultText = is_array($default) ? implode(',', $default) : (is_bool($default) ? ($default ? '1' : '0') : (string) $default);

        if (($old ?? $defaultText) !== $value) {
            DB::table('setting_changes')->insert(['key' => $key, 'old_value' => $old, 'new_value' => mb_substr($value, 0, 255), 'changed_by_name' => auth('admin')->user()?->name ?? 'the system', 'reason' => $reason === null ? null : mb_substr($reason, 0, 255), 'changed_at' => now()]);
        }
    }

    /**
     * @return array<int, array{key: string, label: string, old: string|null, new: string, by: string|null, reason: string|null, at: string}>
     */
    public static function recentChanges(int $limit = 30): array
    {
        return DB::table('setting_changes')->orderByDesc('id')->limit($limit)->get()->map(fn ($c): array => [
            'key' => $c->key, 'label' => self::FIELDS[$c->key][1] ?? $c->key, 'old' => $c->old_value, 'new' => $c->new_value,
            'by' => $c->changed_by_name, 'reason' => $c->reason ?? null, 'at' => substr((string) $c->changed_at, 0, 16),
        ])->all();
    }
}
