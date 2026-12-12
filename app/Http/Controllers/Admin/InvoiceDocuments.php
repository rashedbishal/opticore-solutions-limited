<?php

namespace App\Http\Controllers\Admin;

use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\SiteSetting;
use App\Support\AgencySettings;
use Spatie\LaravelPdf\Facades\Pdf;
use Spatie\LaravelPdf\PdfBuilder;

/**
 * Builds the invoice and receipt PDFs. Shared by the staff and client
 * controllers so both hand out exactly the same document.
 */
class InvoiceDocuments
{
    public static function invoice(Invoice $invoice): PdfBuilder
    {
        $invoice->load(['company', 'serviceOrder']);

        return Pdf::view('pdf.service-invoice', ['invoice' => $invoice, 'company' => $invoice->company, 'order' => $invoice->serviceOrder, 'mushak' => AgencySettings::int('invoicing.use_mushak') === 1, 'seller' => SiteSetting::current()])
            ->format('a4')
            ->name(($invoice->reference ?? 'invoice').'.pdf');
    }

    public static function receipt(Invoice $invoice, InvoicePayment $payment): PdfBuilder
    {
        $invoice->load('company');

        return Pdf::view('pdf.receipt', ['invoice' => $invoice, 'payment' => $payment, 'company' => $invoice->company])
            ->format('a4')
            ->name($payment->receipt_reference.'.pdf');
    }
}
