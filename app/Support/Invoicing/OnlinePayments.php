<?php

namespace App\Support\Invoicing;

use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\InvoicePaymentAttempt;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Support\Orders\OrderNotifications;
use App\Support\PaymentReturnToken;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Paying an invoice online. The browser redirect and the gateway's server
 * notification both land in settle(); whichever one wins the atomic
 * started -> paid switch records the money, the other does nothing.
 */
class OnlinePayments
{
    public function __construct(private readonly InvoiceGateway $gateway, private readonly Invoices $invoices, private readonly OrderNotifications $notifications) {}

    /**
     * Open a payment for (part of) what is still owed. Returns the gateway page URL.
     */
    public function start(Invoice $invoice, User $user, ?string $amount): string
    {
        if (! in_array($invoice->status, [Invoice::ISSUED, Invoice::PARTIALLY_PAID], true)) {
            throw ValidationException::withMessages(['amount' => 'This invoice cannot be paid right now.']);
        }

        if (ServiceOrder::withoutGlobalScopes()->whereKey($invoice->service_order_id)->whereNotNull('cancelled_at')->exists()) {
            throw ValidationException::withMessages(['amount' => 'This order was cancelled. Please contact us about this invoice.']);
        }

        if ($invoice->currency !== 'BDT') {
            throw ValidationException::withMessages(['amount' => 'Online payment is available for BDT invoices only. Please pay by bank transfer.']);
        }

        $outstanding = BigDecimal::of($invoice->outstanding());
        $pay = $amount === null || $amount === '' ? $outstanding : BigDecimal::of($amount);

        if ($pay->isLessThan('1') || $pay->isGreaterThan($outstanding)) {
            throw ValidationException::withMessages(['amount' => "Enter an amount from 1 to {$outstanding}."]);
        }

        $attempt = InvoicePaymentAttempt::create([
            'tran_id' => 'INVPAY-'.Str::upper(Str::random(20)),
            'invoice_id' => $invoice->id,
            'company_id' => $invoice->company_id,
            'user_id' => $user->id,
            'amount' => (string) $pay->toScale(2),
            'currency' => 'BDT',
            'status' => 'started',
        ]);

        try {
            return $this->gateway->start($attempt->tran_id, $attempt->amount, 'BDT', [
                'name' => (string) $user->name,
                'email' => (string) $user->email,
                'phone' => (string) $user->phone_number,
            ], "Invoice {$invoice->reference}", PaymentReturnToken::generate($attempt->tran_id));
        } catch (Throwable $e) {
            $attempt->update(['status' => 'failed', 'failure_reason' => Str::limit($e->getMessage(), 250, '')]);
            Log::warning('Invoice online payment could not start', ['tran_id' => $attempt->tran_id, 'error' => $e->getMessage()]);

            throw ValidationException::withMessages(['amount' => 'The payment page could not be opened. Please try again in a moment.']);
        }
    }

    /**
     * Mark a try as failed or cancelled, unless it already finished.
     */
    public function close(InvoicePaymentAttempt $attempt, string $status): void
    {
        InvoicePaymentAttempt::whereKey($attempt->id)->where('status', 'started')->update(['status' => $status, 'updated_at' => now()]);
    }

    /**
     * Check with the gateway that the money really arrived, then record it once.
     * Returns 'paid', 'already' (another callback did it) or 'rejected'.
     *
     * @param  array<string, mixed>  $payload  what the gateway posted (val_id, bank_tran_id)
     */
    public function settle(InvoicePaymentAttempt $attempt, array $payload): string
    {
        if ($attempt->status === 'paid') {
            return 'already';
        }

        $valId = (string) ($payload['val_id'] ?? '');
        $answer = $valId === '' ? null : $this->gateway->validate($valId);

        $problem = match (true) {
            $answer === null => 'The gateway could not confirm the payment.',
            ! in_array($answer['status'] ?? null, ['VALID', 'VALIDATED'], true) => 'The gateway did not mark it as paid.',
            ($answer['tran_id'] ?? null) !== $attempt->tran_id => 'The reference does not match.',
            ! BigDecimal::of((string) ($answer['amount'] ?? '0'))->isEqualTo($attempt->amount) => 'The amount does not match.',
            ($answer['currency_type'] ?? $answer['currency'] ?? null) !== $attempt->currency => 'The currency does not match.',
            default => null,
        };

        if ($problem !== null) {
            Log::warning('Invoice online payment rejected', ['tran_id' => $attempt->tran_id, 'problem' => $problem]);

            return 'rejected';
        }

        try {
            $outcome = DB::transaction(function () use ($attempt, $valId, $answer): string {
                $claimed = InvoicePaymentAttempt::whereKey($attempt->id)->whereIn('status', ['started', 'failed', 'cancelled'])->update([
                    'status' => 'paid',
                    'val_id' => $valId,
                    'bank_tran_id' => $answer['bank_tran_id'] ?? null,
                    'updated_at' => now(),
                ]);

                if ($claimed === 0) {
                    return 'already';
                }

                $payment = $this->invoices->recordPayment($attempt->invoice, [
                    'method' => 'online',
                    'amount' => $attempt->amount,
                    'note' => "SSLCommerz {$attempt->tran_id}".(($answer['bank_tran_id'] ?? null) ? " / bank ref {$answer['bank_tran_id']}" : ''),
                ]);

                InvoicePaymentAttempt::whereKey($attempt->id)->update(['invoice_payment_id' => $payment->id]);

                return 'paid';
            });
        } catch (Throwable $e) {
            // Money was taken but cannot be booked (for example the invoice was settled by cash meanwhile).
            InvoicePaymentAttempt::whereKey($attempt->id)->update(['status' => 'needs_review', 'val_id' => $valId, 'failure_reason' => Str::limit($e->getMessage(), 250, '')]);
            Log::error('Invoice online payment needs review', ['tran_id' => $attempt->tran_id, 'error' => $e->getMessage()]);

            return 'rejected';
        }

        if ($outcome === 'paid') {
            $payment = InvoicePaymentAttempt::whereKey($attempt->id)->first()?->invoice_payment_id;
            $payment !== null && $this->notifications->paymentReceived(InvoicePayment::withoutGlobalScopes()->findOrFail($payment));
        }

        return $outcome;
    }
}
