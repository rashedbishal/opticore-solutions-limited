<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\InvoicePaymentAttempt;
use App\Support\Invoicing\OnlinePayments;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;

/**
 * Online payment of invoices through SSLCommerz. Separate from the shop's
 * SslCommerzPaymentController, which handles orders and is never used here.
 */
class InvoicePaymentController extends Controller
{
    public function __construct(private readonly OnlinePayments $payments) {}

    public function start(Request $request, Invoice $invoice): SymfonyResponse
    {
        $validated = $request->validate(['amount' => ['nullable', 'numeric', 'min:1']]);

        $url = $this->payments->start($invoice, $request->user(), isset($validated['amount']) ? (string) $validated['amount'] : null);

        return Inertia::location($url);
    }

    public function success(Request $request): RedirectResponse
    {
        $attempt = $this->attempt($request);

        if (! $attempt) {
            return redirect()->route('invoices.index')->with('error', 'We could not find that payment.');
        }

        $result = $this->payments->settle($attempt, $request->all());

        return redirect()->route('invoices.show', $attempt->invoice_id)->with(
            $result === 'rejected' ? 'error' : 'success',
            $result === 'rejected'
                ? 'We could not confirm your payment yet. If money left your account, it will show here once confirmed, or contact us.'
                : 'Payment received. Thank you! Your receipt is below.',
        );
    }

    public function fail(Request $request): RedirectResponse
    {
        return $this->closed($request, 'failed', 'The payment did not go through. You have not been charged. You can try again.');
    }

    public function cancel(Request $request): RedirectResponse
    {
        return $this->closed($request, 'cancelled', 'You cancelled the payment. Nothing was charged.');
    }

    /**
     * The gateway's server-to-server notification.
     */
    public function ipn(Request $request): Response
    {
        $attempt = $this->attempt($request);

        if (! $attempt) {
            return response('NOT FOUND', 404);
        }

        return response($this->payments->settle($attempt, $request->all()) === 'rejected' ? 'REJECTED' : 'OK');
    }

    private function closed(Request $request, string $status, string $message): RedirectResponse
    {
        $attempt = $this->attempt($request);

        if (! $attempt) {
            return redirect()->route('invoices.index');
        }

        $this->payments->close($attempt, $status);

        return redirect()->route('invoices.show', $attempt->invoice_id)->with('error', $message);
    }

    private function attempt(Request $request): ?InvoicePaymentAttempt
    {
        $tranId = (string) $request->input('tran_id');

        return $tranId === '' ? null : InvoicePaymentAttempt::where('tran_id', $tranId)->first();
    }
}
