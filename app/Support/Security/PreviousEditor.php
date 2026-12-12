<?php

namespace App\Support\Security;

use App\Models\Admin;
use App\Models\Company;
use App\Models\EditPermission;
use App\Models\Employee;
use App\Models\Invoice;
use App\Models\Salary;
use App\Models\ServiceOrder;
use App\Support\Orders\OrderNotifications;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

/**
 * A Super Admin changing something sensitive that another Super Admin last
 * changed needs that person's approval (SA-05, SA-06). Another Super Admin may
 * approve in their place; the mother admin is never held back.
 */
class PreviousEditor
{
    /** @var array<string, array{0: string, 1: class-string<Model>, 2: string}> route => [route parameter, record, what happens] */
    private const GUARDED = [
        'admin.payroll.salary' => ['employee', Employee::class, 'change a salary'],
        'admin.invoices.issue' => ['invoice', Invoice::class, 'issue an invoice'],
        'admin.invoices.void' => ['invoice', Invoice::class, 'cancel an invoice'],
        'admin.invoices.credit-notes.store' => ['invoice', Invoice::class, 'give a credit note'],
        'admin.invoices.orders.cancel' => ['order', ServiceOrder::class, 'cancel an order'],
        'admin.invoices.orders.refund' => ['order', ServiceOrder::class, 'record a refund'],
        'admin.companies.suspend' => ['company', Company::class, 'suspend a client company'],
    ];

    /**
     * The permission to use up, true when none is needed, or false when the
     * change has to wait (a request is then on file).
     */
    public function check(Request $request, Admin $admin): EditPermission|bool
    {
        $route = (string) $request->route()?->getName();

        if (! isset(self::GUARDED[$route]) || $admin->is_super_admin || ! $admin->full_access) {
            return true;
        }

        [$parameter, $model, $what] = self::GUARDED[$route];

        // Route models are not looked up yet when this runs: usually just the id.
        $value = $request->route($parameter);
        $subject = $value instanceof Model ? $value : $model::query()->withoutGlobalScopes()->find($value);

        if ($subject === null) {
            return true;
        }

        $previous = $this->lastEditor($route, $subject);

        if ($previous === null || $previous->getKey() === $admin->getKey() || $previous->disabled_at !== null || ! ($previous->is_super_admin || $previous->full_access)) {
            return true;
        }

        $mine = EditPermission::query()->where('route', $route)->where('record', (string) $subject->getKey())->where('requester_admin_id', $admin->getKey());
        $approved = (clone $mine)->where('status', 'approved')->first();

        if ($approved !== null) {
            return $approved;
        }

        if (! (clone $mine)->where('status', 'pending')->exists()) {
            $label = (string) ($subject->getAttribute('reference') ?? $subject->getAttribute('full_name') ?? $subject->getAttribute('name') ?? $subject->getKey());

            EditPermission::create([
                'requester_admin_id' => $admin->getKey(),
                'previous_admin_id' => $previous->getKey(),
                'route' => $route,
                'record' => (string) $subject->getKey(),
                'summary' => mb_substr("{$admin->name} wants to {$what} ({$label}), which {$previous->name} changed last.", 0, 255),
                'url' => mb_substr(url()->previous(), 0, 500),
                'status' => 'pending',
            ]);

            app(OrderNotifications::class)->toStaff($previous, "{$admin->name} needs your approval", 'A change is waiting for you', ["{$admin->name} wants to {$what} ({$label}), which you changed last."], 'Decide', url('/screen/edit-approvals'));
        }

        return false;
    }

    private function lastEditor(string $route, Model $subject): ?Admin
    {
        // A salary change adds a salary record, so the history is on those.
        if ($route === 'admin.payroll.salary') {
            $subject = Salary::query()->where('employee_id', $subject->getKey())->latest('id')->first();
        }

        if ($subject === null || ! method_exists($subject, 'auditLogs')) {
            return null;
        }

        $id = $subject->auditLogs()->where('actor_type', 'admin')->whereIn('action', ['created', 'updated'])->latest('occurred_at')->latest('id')->value('actor_id');

        // Someone who owns the record, or is assigned to it, counts the same as its last editor (SA-04).
        $owner = $subject->getAttribute('counselor_admin_id') ?? $subject->getAttribute('created_by_admin_id');

        return Admin::find($id ?? $owner);
    }
}
