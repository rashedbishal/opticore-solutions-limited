<?php

namespace App\Support\Automation;

use App\Models\Admin;
use App\Models\AutomationRule;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\OrderRequest;
use App\Models\Project;
use App\Support\AgencySettings;
use App\Support\Orders\OrderNotifications;
use App\Support\Projects\ProjectRisk;
use Illuminate\Support\Facades\DB;

/**
 * Runs the approved rules. Each rule tells its people about each matching
 * record once. The only action is telling someone; nothing is changed.
 */
class Automation
{
    /**
     * trigger => [label, what the number means]
     *
     * @var array<string, array{0: string, 1: string}>
     */
    public const TRIGGERS = [
        'invoice_overdue' => ['A client invoice is overdue', 'days overdue'],
        'request_unassigned' => ['An order request has no counselor', 'hours waiting'],
        'expense_waiting' => ['A staff expense is not decided', 'days waiting'],
        'project_risk' => ['A project looks at risk', 'risk points (0 to 100)'],
    ];

    private const STOP_KEY = 'automation.stopped';

    public function __construct(private readonly OrderNotifications $notifications, private readonly ProjectRisk $risk) {}

    public static function stopped(): bool
    {
        return (AgencySettings::all()[self::STOP_KEY] ?? '0') === '1';
    }

    public static function setStopped(bool $stopped): void
    {
        AgencySettings::set(self::STOP_KEY, $stopped ? 1 : 0);
    }

    public function run(): int
    {
        if (self::stopped()) {
            return 0;
        }

        $done = 0;

        foreach (AutomationRule::query()->where('status', 'active')->get() as $rule) {
            $people = $this->people($rule->notify);

            foreach ($this->matches($rule) as $subjectId => [$summary, $url]) {
                $fresh = DB::table('automation_log')->insertOrIgnore(['automation_rule_id' => $rule->id, 'subject_id' => (string) $subjectId, 'summary' => mb_substr($summary, 0, 255), 'ran_at' => now()]);

                if ($fresh !== 1) {
                    continue;
                }

                foreach ($people as $admin) {
                    $this->notifications->toStaff($admin, "{$rule->name}: {$summary}", $rule->name, [$summary], 'Open', url($url));
                }

                $done++;
            }
        }

        return $done;
    }

    /**
     * @return array<string, array{0: string, 1: string}> record id => [what to say, where to look]
     */
    private function matches(AutomationRule $rule): array
    {
        $found = [];

        if ($rule->trigger === 'invoice_overdue') {
            foreach (Invoice::withoutGlobalScopes()->whereIn('status', [Invoice::ISSUED, Invoice::PARTIALLY_PAID])->where('due_on', '<=', now()->subDays($rule->threshold)->toDateString())->where('due_on', '<', now()->toDateString())->get() as $invoice) {
                $found[$invoice->id] = ["Invoice {$invoice->reference} is overdue", "/admin/invoices/{$invoice->id}"];
            }
        } elseif ($rule->trigger === 'request_unassigned') {
            foreach (OrderRequest::withoutGlobalScopes()->whereNull('counselor_admin_id')->where('status', 'new')->where('submitted_at', '<=', now()->subHours($rule->threshold))->get() as $request) {
                $found[$request->id] = ["Request {$request->reference} has no counselor", "/admin/order-requests/{$request->id}"];
            }
        } elseif ($rule->trigger === 'expense_waiting') {
            foreach (Expense::query()->where('status', 'pending')->where('created_at', '<=', now()->subDays($rule->threshold))->get() as $expense) {
                $found[$expense->id] = ["Expense {$expense->reference} is waiting", '/admin/expenses'];
            }
        } elseif ($rule->trigger === 'project_risk') {
            foreach (Project::withoutGlobalScopes()->whereNull('delivered_at')->whereHas('status', fn ($q) => $q->where('is_finished', false))->get() as $project) {
                $risk = $this->risk->for($project);

                if ($risk['score'] >= max(1, $rule->threshold)) {
                    $found[$project->id] = ["{$project->reference}: ".implode(', ', $risk['reasons']), "/admin/projects/{$project->id}"];
                }
            }
        }

        return $found;
    }

    /**
     * @return array<int, Admin>
     */
    private function people(string $notify): array
    {
        return Admin::query()->whereNull('disabled_at')->get()->filter(fn (Admin $a): bool => $notify === 'super_admins'
            ? (bool) $a->full_access
            : $a->canAccess(substr($notify, strlen('permission:'))))->values()->all();
    }
}
