<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\Invoice;
use App\Models\OrderRefund;
use App\Models\Project;
use App\Models\ServiceOrder;
use App\Support\Invoicing\OrderCancellations;
use App\Support\Projects\Projects;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Accounts: confirmed orders, cancelling them, refunds, and suspending a
 * project for non-payment. Gated by the `invoices` permission key.
 */
class ServiceOrderController extends Controller
{
    public function __construct(private readonly OrderCancellations $cancellations) {}

    public function index(): Response
    {
        $orders = ServiceOrder::withoutGlobalScopes()->latest()->limit(100)->get();
        $companies = Company::query()->whereIn('id', $orders->pluck('company_id'))->pluck('name', 'id');
        $projects = Project::withoutGlobalScopes()->whereIn('service_order_id', $orders->pluck('id'))->get()->keyBy('service_order_id');
        $overdue = Invoice::withoutGlobalScopes()->whereIn('status', [Invoice::ISSUED, Invoice::PARTIALLY_PAID])->where('due_on', '<', now()->toDateString())->pluck('service_order_id')->flip();
        $refunds = OrderRefund::query()->whereIn('service_order_id', $orders->pluck('id'))->get()->groupBy('service_order_id');

        return Inertia::render('Admin/Invoice/Orders', [
            'orders' => $orders->map(function (ServiceOrder $o) use ($companies, $projects, $overdue, $refunds): array {
                $project = $projects->get($o->id);

                return [
                    'id' => $o->id,
                    'reference' => $o->reference,
                    'company' => $companies[$o->company_id] ?? '',
                    'total' => "{$o->total} {$o->currency}",
                    'cancelled' => $o->cancelled_at === null ? null : "{$o->cancelled_at->toDateString()}: {$o->cancellation_reason}",
                    'overdue' => $overdue->has($o->id),
                    'refundable' => $this->cancellations->refundable($o),
                    'refunds' => ($refunds->get($o->id) ?? collect())->map(fn (OrderRefund $r): array => ['id' => $r->id, 'text' => "{$r->refunded_on->toDateString()}: {$r->amount} by {$r->method}, {$r->reason}"])->values()->all(),
                    'project' => $project?->reference,
                ];
            })->all(),
        ]);
    }

    public function cancel(Request $request, string $order): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'max:500']]);

        $voided = $this->cancellations->cancel($this->order($order), $validated['reason'], $request->user('admin'));

        return back()->with('success', "Order cancelled. {$voided} unpaid invoice(s) cancelled with it.");
    }

    public function refund(Request $request, string $order): RedirectResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01', 'decimal:0,2'],
            'method' => ['required', 'in:cash,bank_transfer,online'],
            'refunded_on' => ['required', 'date', 'before_or_equal:today'],
            'reason' => ['required', 'string', 'max:500'],
        ]);

        $this->cancellations->refund($this->order($order), (string) $validated['amount'], $validated['method'], $validated['refunded_on'], $validated['reason'], $request->user('admin'));

        return back()->with('success', 'Refund recorded.');
    }

    /**
     * Accounts approves the pause the system points out (BIL-08).
     */
    public function suspend(Request $request, string $order, Projects $projects): RedirectResponse
    {
        $project = Project::withoutGlobalScopes()->where('service_order_id', $this->order($order)->id)->firstOrFail();

        $projects->suspendForNonPayment($project, $request->user('admin'));

        return back()->with('success', 'Project put on hold for non-payment. End the hold on the project page once paid.');
    }

    private function order(string $id): ServiceOrder
    {
        return ServiceOrder::withoutGlobalScopes()->findOrFail($id);
    }
}
