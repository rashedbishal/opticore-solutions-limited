<?php

namespace App\Support\Invoicing;

use App\Models\Admin;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\QuotationVersion;
use App\Models\ServiceOrder;
use App\Support\DocumentNumbers;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use LogicException;

/**
 * Invoices for a service order, one per step of its payment schedule.
 *
 * Decisions encoded here (Tier 1 BIL-*): invoices are created as drafts when an
 * order is confirmed and staff issue them; numbers come from one gap-free series
 * given at issue time; accounts record payments (cash, bank transfer, online);
 * a client that withholds tax pays less and the invoice still counts as settled;
 * no late fees. Existing SSLCommerz payment records are not touched.
 */
class Invoices
{
    /**
     * Split the order into invoices following its payment schedule. Amounts are
     * exact; the last one takes the rounding remainder so they add up to the total.
     *
     * @return array<int, Invoice>
     */
    public function createForOrder(ServiceOrder $order, QuotationVersion $version): array
    {
        $terms = $order->payment_terms;
        $total = BigDecimal::of($order->total);
        $vat = BigDecimal::of($version->vat_amount);
        $left = $total;
        $vatLeft = $vat;
        $invoices = [];

        foreach (array_values($terms) as $index => $term) {
            $last = $index === count($terms) - 1;
            $percent = BigDecimal::of((string) $term['percent']);
            $amount = $last ? $left : $total->multipliedBy($percent)->dividedBy(100, 2, RoundingMode::HalfUp);
            $vatShare = $last ? $vatLeft : $vat->multipliedBy($percent)->dividedBy(100, 2, RoundingMode::HalfUp);
            $left = $left->minus($amount);
            $vatLeft = $vatLeft->minus($vatShare);

            $invoices[] = Invoice::withoutGlobalScopes()->create([
                'company_id' => $order->company_id,
                'service_order_id' => $order->id,
                'position' => $index + 1,
                'label' => $term['label'],
                'currency' => $order->currency,
                'percent' => $percent,
                'amount' => (string) $amount,
                'vat_amount' => (string) $vatShare,
                'status' => Invoice::DRAFT,
            ]);
        }

        return $invoices;
    }

    /**
     * Give the invoice its number and due date and make it visible to the client.
     */
    public function issue(Invoice $invoice, ?CarbonInterface $dueOn = null, ?string $exchangeRate = null): Invoice
    {
        return DB::transaction(function () use ($invoice, $dueOn, $exchangeRate): Invoice {
            $locked = Invoice::withoutGlobalScopes()->whereKey($invoice->getKey())->lockForUpdate()->firstOrFail();

            if ($locked->status !== Invoice::DRAFT) {
                throw new LogicException('Only a draft invoice can be issued.');
            }

            // A payment step can carry its own number of days (QUO-22).
            $stepDays = ServiceOrder::withoutGlobalScopes()->whereKey($locked->service_order_id)->first()?->payment_terms[$locked->position - 1]['due_days'] ?? null;
            $due = $dueOn ?? now()->addDays((int) ($stepDays ?? config('invoicing.default_due_days')));

            if ($due->toDateString() < now()->toDateString()) {
                throw ValidationException::withMessages(['due_on' => 'The due date cannot be in the past.']);
            }

            // Foreign money is counted in BDT at the rate finance gives now, and it stays (QUO-08).
            if ($locked->currency !== 'BDT' && ($exchangeRate === null || BigDecimal::of($exchangeRate)->isLessThanOrEqualTo(0))) {
                throw ValidationException::withMessages(['exchange_rate' => "Enter the rate: how many BDT one {$locked->currency} is worth today."]);
            }

            $locked->update([
                'exchange_rate' => $locked->currency === 'BDT' ? null : $exchangeRate,
                'reference' => DocumentNumbers::nextInSeries('INV'),
                'status' => Invoice::ISSUED,
                'issued_at' => now(),
                'due_on' => $due->toDateString(),
            ]);

            return $invoice->setRawAttributes($locked->getAttributes(), true);
        });
    }

    /**
     * Record money received, and the tax the client kept back, against an invoice.
     *
     * @param  array<string, mixed>  $data  method, amount, and optionally tax_withheld, received_on, note, certificate_path
     */
    public function recordPayment(Invoice $invoice, array $data, ?Admin $by = null): InvoicePayment
    {
        $amount = BigDecimal::of((string) ($data['amount'] ?? 0));
        $withheld = BigDecimal::of((string) ($data['tax_withheld'] ?? 0));

        if (! in_array($data['method'] ?? null, InvoicePayment::METHODS, true)) {
            throw ValidationException::withMessages(['method' => 'Choose cash, bank transfer or online.']);
        }

        if ($amount->isNegative() || $withheld->isNegative() || $amount->plus($withheld)->isZero()) {
            throw ValidationException::withMessages(['amount' => 'Enter the money received, or the tax withheld.']);
        }

        return DB::transaction(function () use ($invoice, $data, $by, $amount, $withheld): InvoicePayment {
            $locked = Invoice::withoutGlobalScopes()->whereKey($invoice->getKey())->lockForUpdate()->firstOrFail();

            if (! in_array($locked->status, [Invoice::ISSUED, Invoice::PARTIALLY_PAID], true)) {
                throw new LogicException('Payments can only be recorded on an issued invoice that is not yet paid.');
            }

            // The same payment sent twice (a repeated request, two tabs, a retry on a slow network) is recorded once: an
            // identical one from the same person in the last half minute is the same click.
            // (only for a person recording by hand: the online and automatic ways have their own once-only checks)
            $duplicate = $by !== null && InvoicePayment::withoutGlobalScopes()->where('invoice_id', $locked->id)
                ->where('method', $data['method'])->where('amount', (string) $amount->toScale(2))->where('tax_withheld', (string) $withheld->toScale(2))
                ->where('recorded_by_admin_id', $by->getKey())->where('created_at', '>=', now()->subSeconds(30))->exists();

            if ($duplicate) {
                throw new LogicException('That payment was just recorded. Check the payments list before recording it again.');
            }

            $outstanding = BigDecimal::of($locked->outstanding());

            if ($amount->plus($withheld)->isGreaterThan($outstanding)) {
                throw ValidationException::withMessages([
                    'amount' => "That is more than the {$outstanding} still owed. Record only what the invoice needs; refund any extra separately.",
                ]);
            }

            /** @var InvoicePayment $payment */
            $payment = InvoicePayment::withoutGlobalScopes()->create([
                'receipt_reference' => DocumentNumbers::nextInSeries('REC'),
                'invoice_id' => $locked->id,
                'company_id' => $locked->company_id,
                'method' => $data['method'],
                'amount' => (string) $amount->toScale(2),
                'tax_withheld' => (string) $withheld->toScale(2),
                'received_on' => $data['received_on'] ?? now()->toDateString(),
                'note' => $data['note'] ?? null,
                'certificate_path' => $data['certificate_path'] ?? null,
                'recorded_by_admin_id' => $by?->getKey(),
                'recorded_by_name' => $by?->name,
            ]);

            $paid = BigDecimal::of($locked->paid_amount)->plus($amount);
            $tax = BigDecimal::of($locked->tax_withheld_amount)->plus($withheld);
            $settled = $paid->plus($tax)->plus($locked->credited_amount ?? '0')->isEqualTo(BigDecimal::of($locked->amount));

            $locked->update([
                'paid_amount' => (string) $paid->toScale(2),
                'tax_withheld_amount' => (string) $tax->toScale(2),
                'status' => $settled ? Invoice::PAID : Invoice::PARTIALLY_PAID,
                'paid_at' => $settled ? now() : null,
            ]);

            $invoice->setRawAttributes($locked->getAttributes(), true);

            return $payment;
        });
    }

    /**
     * Cancel an invoice nothing was paid on.
     */
    public function void(Invoice $invoice): Invoice
    {
        if (! in_array($invoice->status, [Invoice::DRAFT, Invoice::ISSUED], true) || (float) $invoice->paid_amount > 0 || (float) $invoice->tax_withheld_amount > 0) {
            throw new LogicException('Only an invoice with no payments can be voided.');
        }

        $invoice->update(['status' => Invoice::VOID]);

        return $invoice;
    }
}
