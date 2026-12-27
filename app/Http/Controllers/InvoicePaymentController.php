<?php

namespace App\Http\Controllers;

use App\Models\Invoice;
use App\Models\InvoicePaymentAttempt;
use App\Models\User;
use App\Support\Invoicing\OnlinePayments;
use App\Support\PaymentReturnToken;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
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

        $this->signBackIn($request, $attempt);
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
        $this->signBackIn($request, $attempt);

        return redirect()->route('invoices.show', $attempt->invoice_id)->with('error', $message);
    }

    /**
     * The gateway sends the browser back with a cross-site POST, which does not carry the session cookie, so the
     * client would land on the sign-in page. The one-time token that left with the payment (and comes back with it)
     * proves this is the same browser: the client who started the payment is signed in again, once. Not used by
     * the gateway's server notification.
     */
    private function signBackIn(Request $request, InvoicePaymentAttempt $attempt): void
    {
        $genuine = PaymentReturnToken::consume($attempt->tran_id, $request->input('value_c'));

        if (! $genuine || Auth::guard('web')->check() || $attempt->user_id === null) {
            return;
        }

        $user = User::query()->find($attempt->user_id);

        if ($user !== null && (string) $user->company_id === (string) $attempt->company_id) {
            Auth::guard('web')->login($user);
            $request->session()->regenerate();
        }
    }

    private function attempt(Request $request): ?InvoicePaymentAttempt
    {
        $tranId = (string) $request->input('tran_id');

        return $tranId === '' ? null : InvoicePaymentAttempt::where('tran_id', $tranId)->first();
    }
}
