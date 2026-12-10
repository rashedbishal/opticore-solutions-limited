<?php

namespace App\Support\Invoicing;

use App\Models\Admin;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\OrderRefund;
use App\Models\ServiceOrder;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Cancelling a confirmed order and recording refunds (QUO-25). Invoices nobody
 * has paid anything on are cancelled with it; ones with money on them stay, so
 * accounts can decide what to refund.
 */
class OrderCancellations
{
    public function __construct(private readonly Invoices $invoices) {}

    public function cancel(ServiceOrder $order, string $reason, Admin $by): int
    {
        if ($order->cancelled_at !== null) {
            throw ValidationException::withMessages(['reason' => 'This order is already cancelled.']);
        }

        return DB::transaction(function () use ($order, $reason, $by): int {
            $voided = 0;

            foreach (Invoice::withoutGlobalScopes()->where('service_order_id', $order->id)->whereIn('status', [Invoice::DRAFT, Invoice::ISSUED])->lockForUpdate()->get() as $invoice) {
                if (BigDecimal::of($invoice->paid_amount)->isZero() && BigDecimal::of($invoice->tax_withheld_amount)->isZero()) {
                    $this->invoices->void($invoice);
                    $voided++;
                }
            }

            $order->update(['status' => 'cancelled', 'cancelled_at' => now(), 'cancellation_reason' => $reason, 'cancelled_by_name' => $by->name]);

            return $voided;
        });
    }

    /**
     * What the client has paid on this order and has not had back.
     */
    public function refundable(ServiceOrder $order): string
    {
        $paid = (string) InvoicePayment::withoutGlobalScopes()
            ->whereIn('invoice_id', Invoice::withoutGlobalScopes()->where('service_order_id', $order->id)->select('id'))
            ->sum('amount');
        $returned = (string) OrderRefund::query()->where('service_order_id', $order->id)->sum('amount');

        return (string) BigDecimal::of($paid)->minus($returned)->toScale(2);
    }

    public function refund(ServiceOrder $order, string $amount, string $method, string $date, string $reason, Admin $by): OrderRefund
    {
        return DB::transaction(function () use ($order, $amount, $method, $date, $reason, $by): OrderRefund {
            ServiceOrder::withoutGlobalScopes()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            $available = $this->refundable($order);

            if (BigDecimal::of($amount)->isGreaterThan($available)) {
                throw ValidationException::withMessages(['amount' => "Only {$available} {$order->currency} can still be refunded on this order."]);
            }

            return OrderRefund::create(['service_order_id' => $order->id, 'amount' => $amount, 'method' => $method, 'refunded_on' => $date, 'reason' => $reason, 'recorded_by_name' => $by->name]);
        });
    }
}
