<?php

namespace App\Http\Controllers;

use App\Models\Quotation;
use App\Models\QuotationVersion;
use App\Support\Orders\OrderNotifications;
use App\Support\Quotations\Quotations;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use LogicException;
use Spatie\LaravelPdf\Facades\Pdf;
use Spatie\LaravelPdf\PdfBuilder;

/**
 * A client's quotations. The BelongsToCompany scope limits every query to the
 * signed-in client's company, and drafts or quotations waiting for internal
 * approval are never shown. The client approves or rejects the whole
 * quotation (Tier 1 QUO-16 A).
 */
class QuotationController extends Controller
{
    /** Statuses a client may see. */
    private const VISIBLE = [Quotation::SENT, Quotation::APPROVED, Quotation::REJECTED, Quotation::EXPIRED];

    public function __construct(
        private readonly Quotations $quotations,
        private readonly OrderNotifications $notifications,
    ) {}

    public function index(): Response
    {
        return Inertia::render('Quotations/Index', [
            'quotations' => Quotation::query()->whereIn('status', self::VISIBLE)->with('orderRequest.service:id,name')->latest()->get()
                ->map(function (Quotation $quotation): array {
                    $version = $quotation->currentVersion();

                    return [
                        'id' => $quotation->id,
                        'reference' => $quotation->reference,
                        'service' => $quotation->orderRequest?->service->name,
                        'status' => $quotation->status,
                        'total' => $version->total,
                        'currency' => $version->currency,
                        'valid_until' => $version->valid_until?->toDateString(),
                    ];
                }),
        ]);
    }

    public function show(Quotation $quotation): Response
    {
        $this->ensureVisible($quotation);
        $this->quotations->expireOverdue();
        $quotation->refresh();

        return Inertia::render('Quotations/Show', [
            'quotation' => [
                'id' => $quotation->id,
                'reference' => $quotation->reference,
                'status' => $quotation->status,
                'service' => $quotation->orderRequest?->service->name,
                'renewal_requested' => $quotation->renewal_requested_at !== null,
                'order_reference' => $quotation->serviceOrder?->reference,
            ],
            'version' => $this->versionData($quotation->currentVersion()),
        ]);
    }

    public function approve(Request $request, Quotation $quotation): RedirectResponse
    {
        $this->ensureVisible($quotation);

        try {
            $order = $this->quotations->approve($quotation, $request->user(), $request->ip(), $request->userAgent());
        } catch (LogicException $e) {
            return back()->withErrors(['quotation' => $e->getMessage()]);
        }

        $this->notifications->quotationApproved($quotation->refresh(), $order);

        return back()->with('success', "Thank you. Your order {$order->reference} is confirmed.");
    }

    public function reject(Request $request, Quotation $quotation): RedirectResponse
    {
        $this->ensureVisible($quotation);
        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:2000']]);

        try {
            $this->quotations->reject($quotation, $request->user(), $validated['reason'] ?? null, $request->ip(), $request->userAgent());
        } catch (LogicException $e) {
            return back()->withErrors(['quotation' => $e->getMessage()]);
        }

        $this->notifications->quotationRejected($quotation->refresh());

        return back()->with('success', 'You declined this quotation. Your counselor will be in touch.');
    }

    public function renew(Quotation $quotation): RedirectResponse
    {
        $this->ensureVisible($quotation);

        try {
            $this->quotations->requestRenewal($quotation);
        } catch (LogicException $e) {
            return back()->withErrors(['quotation' => $e->getMessage()]);
        }

        $this->notifications->renewalRequested($quotation->refresh());

        return back()->with('success', 'We asked your counselor to renew this quotation.');
    }

    public function pdf(Quotation $quotation): PdfBuilder
    {
        $this->ensureVisible($quotation);
        $quotation->load('company', 'orderRequest.service');

        return Pdf::view('pdf.quotation', [
            'quotation' => $quotation,
            'version' => $quotation->currentVersion(),
            'company' => $quotation->company,
            'service' => $quotation->orderRequest?->service->name,
        ])->format('a4')->name($quotation->reference.'.pdf');
    }

    /**
     * Drafts and quotations waiting for internal approval do not exist for clients.
     */
    private function ensureVisible(Quotation $quotation): void
    {
        abort_unless(in_array($quotation->status, self::VISIBLE, true), 404);
    }

    /**
     * @return array<string, mixed>
     */
    private function versionData(QuotationVersion $version): array
    {
        return [
            'version' => $version->version,
            'currency' => $version->currency,
            'lines' => $version->lines,
            'subtotal' => $version->subtotal,
            'discount_percent' => $version->discount_percent,
            'discount_amount' => $version->discount_amount,
            'vat_rate' => $version->vat_rate,
            'vat_amount' => $version->vat_amount,
            'prices_include_vat' => $version->prices_include_vat,
            'total' => $version->total,
            'payment_terms' => collect($version->payment_terms)->map(fn (array $term): array => $term + [
                'amount' => number_format((float) $version->total * (float) $term['percent'] / 100, 2, '.', ''),
            ])->all(),
            'terms' => $version->fullTerms(),
            'notes' => $version->notes,
            'scope' => $version->getAttribute('scope'),
            'assumptions' => $version->getAttribute('assumptions'),
            'exclusions' => $version->getAttribute('exclusions'),
            'deliverables_text' => $version->getAttribute('deliverables_text'),
            'revisions_included' => $version->getAttribute('revisions_included'),
            'estimated_delivery_days' => $version->estimated_delivery_days,
            'valid_until' => $version->valid_until?->toDateString(),
        ];
    }
}
