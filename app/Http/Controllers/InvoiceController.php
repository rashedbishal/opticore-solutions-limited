<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Admin\InvoiceDocuments;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\LaravelPdf\PdfBuilder;

/**
 * A client's invoices. The BelongsToCompany scope limits every query to the
 * signed-in client's company; drafts and cancelled invoices are never shown.
 */
class InvoiceController extends Controller
{
    private const VISIBLE = [Invoice::ISSUED, Invoice::PARTIALLY_PAID, Invoice::PAID];

    public function index(): Response
    {
        return Inertia::render('Invoices/Index', [
            'invoices' => Invoice::query()->whereIn('status', self::VISIBLE)->with('serviceOrder:id,reference')
                ->orderByRaw("case status when 'issued' then 0 when 'partially_paid' then 1 else 2 end")
                ->orderBy('due_on')->get()
                ->map(fn (Invoice $invoice): array => [
                    'id' => $invoice->id,
                    'reference' => $invoice->reference,
                    'label' => $invoice->label,
                    'order' => $invoice->serviceOrder->reference,
                    'currency' => $invoice->currency,
                    'amount' => $invoice->amount,
                    'outstanding' => $invoice->outstanding(),
                    'status' => $invoice->status,
                    'due_on' => $invoice->due_on?->toDateString(),
                    'overdue' => $invoice->status !== Invoice::PAID && $invoice->due_on !== null && $invoice->due_on->toDateString() < now()->toDateString(),
                ]),
        ]);
    }

    public function show(Invoice $invoice): Response
    {
        $this->ensureVisible($invoice);
        $invoice->load(['serviceOrder', 'payments']);

        return Inertia::render('Invoices/Show', [
            'invoice' => [
                'id' => $invoice->id,
                'reference' => $invoice->reference,
                'label' => $invoice->label,
                'status' => $invoice->status,
                'currency' => $invoice->currency,
                'amount' => $invoice->amount,
                'vat_amount' => $invoice->vat_amount,
                'paid_amount' => $invoice->paid_amount,
                'tax_withheld_amount' => $invoice->tax_withheld_amount,
                'credited_amount' => $invoice->credited_amount,
                'outstanding' => $invoice->outstanding(),
                'due_on' => $invoice->due_on?->toDateString(),
                'order' => $invoice->serviceOrder->reference,
            ],
            'payments' => $invoice->payments->map(fn (InvoicePayment $payment): array => [
                'id' => $payment->id,
                'receipt' => $payment->receipt_reference,
                'method' => $payment->method,
                'amount' => $payment->amount,
                'received_on' => $payment->received_on->toDateString(),
            ])->all(),
        ]);
    }

    public function pdf(Invoice $invoice): PdfBuilder
    {
        $this->ensureVisible($invoice);

        return InvoiceDocuments::invoice($invoice);
    }

    public function receipt(Invoice $invoice, InvoicePayment $payment): PdfBuilder
    {
        $this->ensureVisible($invoice);
        abort_unless($payment->invoice_id === $invoice->id, 404);

        return InvoiceDocuments::receipt($invoice, $payment);
    }

    private function ensureVisible(Invoice $invoice): void
    {
        abort_unless(in_array($invoice->status, self::VISIBLE, true), 404);
    }
}
