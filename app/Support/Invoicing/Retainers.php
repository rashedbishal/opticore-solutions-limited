<?php

namespace App\Support\Invoicing;

use App\Models\Admin;
use App\Models\Invoice;
use App\Models\Project;
use App\Models\ProjectTemplate;
use App\Models\Retainer;
use App\Models\ServiceOrder;
use App\Support\Orders\OrderNotifications;
use App\Support\Projects\Projects;
use Illuminate\Support\Facades\DB;

/**
 * Makes each month's draft invoice (and work cycle) for the active retainers.
 * Safe to run again: a month is only done once per retainer.
 */
class Retainers
{
    public function __construct(private readonly Projects $projects, private readonly OrderNotifications $notifications) {}

    /**
     * @return int how many retainers were billed
     */
    public function run(?string $period = null): int
    {
        $period ??= now('Asia/Dhaka')->format('Y-m');
        $monthStart = $period.'-01';
        $done = 0;

        Retainer::query()->where('is_active', true)->whereDate('starts_on', '<=', "{$period}-28")
            ->where(fn ($q) => $q->whereNull('ends_on')->orWhereDate('ends_on', '>=', $monthStart))
            ->where(fn ($q) => $q->whereNull('last_period')->orWhere('last_period', '<', $period))
            ->get()->each(function (Retainer $retainer) use ($period, &$done): void {
                $order = ServiceOrder::withoutGlobalScopes()->find($retainer->service_order_id);

                // A cancelled order bills nothing more.
                if ($order === null || $order->cancelled_at !== null) {
                    $retainer->update(['is_active' => false]);

                    return;
                }

                DB::transaction(function () use ($retainer, $order, $period): void {
                    Invoice::withoutGlobalScopes()->create([
                        'company_id' => $order->company_id,
                        'service_order_id' => $order->id,
                        'position' => (int) Invoice::withoutGlobalScopes()->where('service_order_id', $order->id)->max('position') + 1,
                        'label' => "{$retainer->label} {$period}",
                        'currency' => $order->currency,
                        'percent' => 0,
                        'amount' => $retainer->amount,
                        'vat_amount' => $retainer->vat_amount,
                        'status' => Invoice::DRAFT,
                    ]);

                    $template = $retainer->project_template_id === null ? null : ProjectTemplate::query()->where('is_active', true)->find($retainer->project_template_id);
                    $project = Project::withoutGlobalScopes()->where('service_order_id', $order->id)->first();

                    if ($template !== null && $project !== null) {
                        $this->projects->applyTemplate($project, $template);
                    }

                    $retainer->update(['last_period' => $period]);
                });

                $done++;
                Admin::query()->whereNull('disabled_at')->get()->filter(fn (Admin $a): bool => $a->canAccess('invoices'))
                    ->each(fn (Admin $a) => $this->notifications->toStaff($a, "Retainer invoice to review: {$retainer->label} {$period}", 'A draft invoice is ready', ["The monthly invoice for \"{$retainer->label}\" is a draft. Please review and issue it."], 'Open invoices', route('admin.invoices.index')));
            });

        return $done;
    }
}
