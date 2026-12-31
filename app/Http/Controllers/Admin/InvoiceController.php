<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CreditNote;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Support\Invoicing\Invoices;
use App\Support\Orders\OrderNotifications;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use LogicException;
use Spatie\LaravelPdf\PdfBuilder;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Accounts: review and issue invoices, record payments, download receipts and
 * tax certificates. Access is by the `invoices` permission key from the route name.
 */
class InvoiceController extends Controller
{
    public function __construct(
        private readonly Invoices $invoices,
        private readonly OrderNotifications $notifications,
    ) {}

    public function index(Request $request): Response
    {
        $status = $request->query('status');

        return Inertia::render('Admin/Invoice/Index', [
            'status' => $status,
            'invoices' => Invoice::query()
                ->with(['company:id,name', 'serviceOrder:id,reference'])
                ->when(in_array($status, ['draft', 'issued', 'partially_paid', 'paid', 'void'], true), fn ($q) => $q->where('status', $status))
                ->when($status === 'overdue', fn ($q) => $q->whereIn('status', [Invoice::ISSUED, Invoice::PARTIALLY_PAID])->where('due_on', '<', now()->toDateString()))
                ->orderByRaw("case status when 'issued' then 0 when 'partially_paid' then 1 when 'draft' then 2 when 'paid' then 3 else 4 end")
                ->orderBy('due_on')
                ->limit(300)
                ->get()
                ->map(fn (Invoice $invoice): array => [
                    'id' => $invoice->id,
                    'reference' => $invoice->reference,
                    'label' => $invoice->label,
                    'company' => data_get($invoice, 'company.name') ?? '—',
                    'order' => data_get($invoice, 'serviceOrder.reference') ?? '—',
                    'currency' => $invoice->currency,
                    'amount' => $invoice->amount,
                    'outstanding' => $invoice->outstanding(),
                    'status' => $invoice->status,
                    'due_on' => $invoice->due_on?->toDateString(),
                    'overdue' => $this->isOverdue($invoice),
                ]),
        ]);
    }

    public function show(Invoice $invoice): Response
    {
        $invoice->load(['company', 'serviceOrder', 'payments']);

        return Inertia::render('Admin/Invoice/Show', [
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
                'outstanding' => $invoice->outstanding(),
                'credited_amount' => $invoice->credited_amount,
                'exchange_rate' => $invoice->getAttribute('exchange_rate'),
                'disputed_reason' => $invoice->disputed_reason,
                'credit_notes' => CreditNote::query()->where('invoice_id', $invoice->id)->latest()->get()->map(fn (CreditNote $n): array => ['id' => $n->id, 'reference' => $n->reference, 'amount' => $n->amount, 'reason' => $n->reason, 'status' => $n->status])->all(),
                'due_on' => $invoice->due_on?->toDateString(),
                'issued_at' => $invoice->issued_at?->toIso8601String(),
                'paid_at' => $invoice->paid_at?->toIso8601String(),
                'overdue' => $this->isOverdue($invoice),
                'company' => ['name' => data_get($invoice, 'company.name') ?? '—', 'phone' => data_get($invoice, 'company.phone')],
                'order' => data_get($invoice, 'serviceOrder.reference') ?? '—',
            ],
            'payments' => $invoice->payments->map(fn (InvoicePayment $payment): array => [
                'id' => $payment->id,
                'receipt' => $payment->receipt_reference,
                'method' => $payment->method,
                'amount' => $payment->amount,
                'tax_withheld' => $payment->tax_withheld,
                'received_on' => $payment->received_on->toDateString(),
                'note' => $payment->note,
                'has_certificate' => $payment->certificate_path !== null,
                'recorded_by' => $payment->recorded_by_name,
            ])->all(),
            'defaultDueDays' => (int) config('invoicing.default_due_days'),
        ]);
    }

    public function issue(Request $request, Invoice $invoice): RedirectResponse
    {
        $validated = $request->validate(['due_on' => ['nullable', 'date', 'after_or_equal:today'], 'exchange_rate' => ['nullable', 'numeric', 'gt:0', 'max:100000']]);

        try {
            $this->invoices->issue($invoice, isset($validated['due_on']) ? Carbon::parse($validated['due_on']) : null, isset($validated['exchange_rate']) ? (string) $validated['exchange_rate'] : null);
        } catch (LogicException $e) {
            return back()->withErrors(['invoice' => $e->getMessage()]);
        }

        $this->notifications->invoiceIssued($invoice->refresh());

        return back()->with('success', "Invoice {$invoice->reference} issued and sent to the client.");
    }

    public function recordPayment(Request $request, Invoice $invoice): RedirectResponse
    {
        $validated = $request->validate([
            'method' => ['required', Rule::in(InvoicePayment::METHODS)],
            'amount' => ['required', 'numeric', 'min:0', 'max:1000000000'],
            'tax_withheld' => ['nullable', 'numeric', 'min:0', 'max:1000000000'],
            'received_on' => ['nullable', 'date', 'before_or_equal:'.now('Asia/Dhaka')->toDateString()],
            'note' => ['nullable', 'string', 'max:255'],
            // The client's tax deduction certificate (Tier 1 BIL-04 A): required when tax was withheld.
            'certificate' => [Rule::requiredIf(fn () => (float) $request->input('tax_withheld') > 0), 'nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ]);

        $path = $request->file('certificate')?->store('tax-certificates', 'local');

        try {
            $payment = $this->invoices->recordPayment($invoice, [
                'method' => $validated['method'],
                'amount' => $validated['amount'],
                'tax_withheld' => $validated['tax_withheld'] ?? 0,
                'received_on' => $validated['received_on'] ?? null,
                'note' => $validated['note'] ?? null,
                'certificate_path' => $path,
            ], $request->user('admin'));
        } catch (LogicException $e) {
            return back()->withErrors(['invoice' => $e->getMessage()]);
        }

        $this->notifications->paymentReceived($payment);

        return back()->with('success', "Payment recorded. Receipt {$payment->receipt_reference} was sent to the client.");
    }

    public function void(Invoice $invoice): RedirectResponse
    {
        try {
            $this->invoices->void($invoice);
        } catch (LogicException $e) {
            return back()->withErrors(['invoice' => $e->getMessage()]);
        }

        return back()->with('success', 'Invoice cancelled.');
    }

    public function pdf(Invoice $invoice): PdfBuilder
    {
        abort_if($invoice->status === Invoice::DRAFT, 404);

        return InvoiceDocuments::invoice($invoice);
    }

    public function receipt(Invoice $invoice, InvoicePayment $payment): PdfBuilder
    {
        abort_unless($payment->invoice_id === $invoice->id, 404);

        return InvoiceDocuments::receipt($invoice, $payment);
    }

    public function certificate(Invoice $invoice, InvoicePayment $payment): StreamedResponse
    {
        abort_unless($payment->invoice_id === $invoice->id && $payment->certificate_path !== null, 404);
        abort_unless(Storage::disk('local')->exists($payment->certificate_path), 404);

        return Storage::disk('local')->download($payment->certificate_path);
    }

    private function isOverdue(Invoice $invoice): bool
    {
        return in_array($invoice->status, [Invoice::ISSUED, Invoice::PARTIALLY_PAID], true)
            && $invoice->due_on !== null
            && $invoice->due_on->toDateString() < now()->toDateString();
    }
}
