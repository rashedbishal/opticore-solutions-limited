<?php

namespace App\Support\Invoicing;

use App\Models\Invoice;
use App\Models\Project;
use App\Models\ProjectHold;
use App\Support\Projects\Projects;

/**
 * A project paused for non-payment starts again by itself once nothing on its
 * order is overdue (BIL-09).
 */
class Restoration
{
    public const REASON = 'Payment overdue';

    public function __construct(private readonly Projects $projects) {}

    public function check(string $serviceOrderId): void
    {
        $overdue = Invoice::withoutGlobalScopes()->where('service_order_id', $serviceOrderId)
            ->whereIn('status', [Invoice::ISSUED, Invoice::PARTIALLY_PAID])->whereNull('disputed_at')
            ->where('due_on', '<', now()->toDateString())->exists();

        if ($overdue) {
            return;
        }

        $project = Project::withoutGlobalScopes()->where('service_order_id', $serviceOrderId)->first();
        $hold = $project === null ? null : ProjectHold::query()->where('project_id', $project->id)->where('status', 'active')->where('reason', self::REASON)->first();

        if ($hold !== null) {
            $this->projects->endHold($hold);
        }
    }
}
