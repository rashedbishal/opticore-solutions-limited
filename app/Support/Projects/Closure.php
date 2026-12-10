<?php

namespace App\Support\Projects;

use App\Models\Admin;
use App\Models\ClosureRule;
use App\Models\Employee;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\OrderRequest;
use App\Models\Project;
use App\Models\Service;
use Illuminate\Validation\ValidationException;

/**
 * Closing a project's books: automatic checks, the checklist for its kind of
 * project, and the person with the final say.
 */
class Closure
{
    public const AUTHORITIES = ['pm' => 'Project manager', 'accounts' => 'Accounts', 'super_admin' => 'Super Admin'];

    public const STANDARD_ITEMS = ['Final files handed over to the client', 'Client feedback received', 'Project files archived'];

    /**
     * @return array{items: array<int, string>, authority: string}
     */
    public function rule(Project $project): array
    {
        $category = $this->categoryId($project);
        $rule = ($category === null ? null : ClosureRule::query()->where('category_id', $category)->first())
            ?? ClosureRule::query()->whereNull('category_id')->first();

        return $rule === null
            ? ['items' => self::STANDARD_ITEMS, 'authority' => 'accounts']
            : ['items' => $rule->items, 'authority' => $rule->authority];
    }

    /**
     * What the system checks for itself.
     *
     * @return array<int, array{label: string, done: bool}>
     */
    public function automatic(Project $project): array
    {
        return [
            ['label' => 'Marked as delivered', 'done' => $project->delivered_at !== null],
            ['label' => 'Every invoice paid or cancelled', 'done' => ! Invoice::withoutGlobalScopes()->where('service_order_id', $project->service_order_id)->whereNotIn('status', [Invoice::PAID, Invoice::VOID])->exists()],
            ['label' => 'No expense waiting for approval or payment', 'done' => ! Expense::query()->where('project_id', $project->id)->whereNotIn('status', ['reimbursed', 'rejected'])->exists()],
        ];
    }

    public function mayClose(Project $project, Admin $admin): bool
    {
        if ($admin->is_super_admin || $admin->full_access) {
            return true;
        }

        return match ($this->rule($project)['authority']) {
            'pm' => $project->pm_employee_id !== null && Employee::query()->whereKey($project->pm_employee_id)->where('admin_id', $admin->getKey())->exists(),
            'accounts' => $admin->canAccess('invoices'),
            default => false,
        };
    }

    /**
     * @param  array<int, string>  $ticked
     */
    public function close(Project $project, array $ticked, Admin $by): void
    {
        $problem = match (true) {
            $project->getAttribute('closed_at') !== null => 'This project is already closed.',
            ! $this->mayClose($project, $by) => 'Closing this kind of project is for: '.self::AUTHORITIES[$this->rule($project)['authority']].'.',
            collect($this->automatic($project))->contains('done', false) => 'Not everything checked by the system is done yet.',
            array_diff($this->rule($project)['items'], $ticked) !== [] => 'Tick every item on the checklist.',
            default => null,
        };

        if ($problem !== null) {
            throw ValidationException::withMessages(['closure' => $problem]);
        }

        $project->forceFill(['closed_at' => now(), 'closed_by_name' => $by->name])->save();
        $project->writeAudit('updated', [], ['closure_checklist' => $ticked]);
    }

    public function reopen(Project $project, string $reason, Admin $by): void
    {
        if (! ($by->is_super_admin || $by->full_access)) {
            throw ValidationException::withMessages(['closure' => 'Only a Super Admin can reopen a closed project.']);
        }

        $project->forceFill(['closed_at' => null, 'closed_by_name' => null])->save();
        $project->writeAudit('updated', [], ['reopened_by' => $by->name], $reason);
    }

    private function categoryId(Project $project): ?int
    {
        $requestId = $project->serviceOrder()->withoutGlobalScopes()->first()?->quotation?->order_request_id;
        $serviceId = $requestId === null ? null : OrderRequest::withoutGlobalScopes()->whereKey($requestId)->value('service_id');
        $category = $serviceId === null ? null : Service::withTrashed()->whereKey($serviceId)->value('category_id');

        return $category === null ? null : (int) $category;
    }
}
