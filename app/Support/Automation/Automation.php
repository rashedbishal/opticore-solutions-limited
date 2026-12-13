<?php

namespace App\Support\Automation;

use App\Models\Admin;
use App\Models\AutomationRule;
use App\Models\DeliverableVersion;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\OrderRequest;
use App\Models\Project;
use App\Models\ProjectTask;
use App\Models\Quotation;
use App\Models\SubProject;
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
        'quotation_approved' => ['A client approved a quotation', 'looks back this many hours (0 = one day)'],
        'subproject_approved' => ['A sub-project was approved', 'looks back this many hours (0 = one day)'],
        'task_completed' => ['A task was finished', 'looks back this many hours (0 = one day)'],
        'client_approval_delay' => ['A file waits for the client to decide', 'days waiting'],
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
        } elseif ($rule->trigger === 'quotation_approved') {
            foreach (Quotation::withoutGlobalScopes()->where('status', 'approved')->where('decided_at', '>=', now()->subHours($this->lookBack($rule)))->get() as $quotation) {
                $found[$quotation->id] = ["Quotation {$quotation->reference} was approved by the client", "/admin/quotations/{$quotation->id}"];
            }
        } elseif ($rule->trigger === 'subproject_approved') {
            foreach (SubProject::query()->with('project:id,reference')->where('approval', 'approved')->where('decided_at', '>=', now()->subHours($this->lookBack($rule)))->get() as $sub) {
                $found[$sub->id] = ["Sub-project \"{$sub->name}\" of {$sub->project?->reference} was approved", "/admin/projects/{$sub->project_id}"];
            }
        } elseif ($rule->trigger === 'task_completed') {
            $rows = ProjectTask::query()->with('subProject.project')->whereHas('status', fn ($q) => $q->where('is_finished', true))->where('updated_at', '>=', now()->subHours($this->lookBack($rule)))->get();

            foreach ($rows as $task) {
                $found[$task->id] = ["Task \"{$task->title}\" in {$task->subProject->project->reference} is finished", "/admin/projects/{$task->subProject->project_id}"];
            }
        } elseif ($rule->trigger === 'client_approval_delay') {
            foreach (DeliverableVersion::query()->with('deliverable')->whereNotNull('released_at')->whereNull('client_decision')->where('released_at', '<=', now()->subDays(max(1, $rule->threshold)))->get() as $version) {
                $found[(string) $version->id] = ["\"{$version->deliverable?->name}\" (version {$version->version}) has waited for the client's decision", "/admin/projects/{$version->deliverable?->project_id}"];
            }
        }

        return $found;
    }

    private function lookBack(AutomationRule $rule): int
    {
        return $rule->threshold > 0 ? (int) $rule->threshold : 24;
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
