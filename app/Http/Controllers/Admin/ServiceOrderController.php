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
        $overdue = Invoice::withoutGlobalScopes()->whereIn('status', [Invoice::ISSUED, Invoice::PARTIALLY_PAID])->whereNull('disputed_at')->where('due_on', '<', now()->toDateString())->pluck('service_order_id')->flip();
        // Orders from the same request are one job: the first is the original, later ones are changes to it.
        $originals = ServiceOrder::withoutGlobalScopes()->whereIn('order_request_id', $orders->pluck('order_request_id')->filter())->orderBy('created_at')->orderBy('reference')
            ->get(['id', 'order_request_id', 'reference'])->groupBy('order_request_id')->map(fn ($group) => $group->first());
        $refunds = OrderRefund::query()->whereIn('service_order_id', $orders->pluck('id'))->get()->groupBy('service_order_id');

        return Inertia::render('Admin/Invoice/Orders', [
            'orders' => $orders->map(function (ServiceOrder $o) use ($companies, $projects, $overdue, $refunds, $originals): array {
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
                    'change_of' => isset($originals[$o->order_request_id]) && $originals[$o->order_request_id]->id !== $o->id ? $originals[$o->order_request_id]->reference : null,
                    // A change in scope is priced as another quotation on the same request (QUO-24).
                    'change_url' => $o->order_request_id === null || $o->cancelled_at !== null ? null : route('admin.order-requests.quotations.create', $o->order_request_id),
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
            'refunded_on' => ['required', 'date', 'before_or_equal:'.now('Asia/Dhaka')->toDateString()],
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
