<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Models\QuotationVersion;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Orders\OrderNotifications;
use App\Support\Quotations\Quotations;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use LogicException;

/**
 * Counselors write, send and revise quotations for an order request; a Super
 * Admin approves the ones that are over the limits. Access is by the
 * `order-requests` permission key from the route name.
 */
class QuotationController extends Controller
{
    public function __construct(
        private readonly Quotations $quotations,
        private readonly ApprovalEngine $approvals,
        private readonly OrderNotifications $notifications,
    ) {}

    public function create(OrderRequest $orderRequest): Response
    {
        // One line for each service in the request, named after it; the counselor types the prices.
        $orderRequest->loadMissing('service:id,name');
        $names = collect([data_get($orderRequest, 'service.name') ?? 'Service'])->concat($orderRequest->items()->with('service:id,name')->get()->map(fn ($item): string => data_get($item, 'service.name') ?? 'Service'));
        $lines = $names->map(fn (string $name): array => ['description' => $name, 'quantity' => 1, 'unit_price' => 0])->values()->all();

        return Inertia::render('Admin/Quotation/Edit', [
            'orderRequest' => $this->requestSummary($orderRequest),
            'quotation' => null,
            'version' => null,
            'versions' => [],
            'approval' => null,
            'defaults' => $this->defaults() + ['lines' => $lines],
        ]);
    }

    public function store(Request $request, OrderRequest $orderRequest): RedirectResponse
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        $quotation = $this->quotations->create($orderRequest, $admin, $this->content($request));

        return redirect()
            ->route('admin.order-requests.quotations.show', [$orderRequest, $quotation])
            ->with('success', 'Quotation saved as a draft.');
    }

    public function show(OrderRequest $orderRequest, Quotation $quotation): Response
    {
        $this->ensureBelongs($orderRequest, $quotation);

        $version = $quotation->currentVersion();

        return Inertia::render('Admin/Quotation/Edit', [
            'orderRequest' => $this->requestSummary($orderRequest),
            'quotation' => [
                'id' => $quotation->id,
                'reference' => $quotation->reference,
                'status' => $quotation->status,
                'current_version' => $quotation->current_version,
                'created_by' => $quotation->created_by_name,
                'rejection_reason' => $quotation->rejection_reason,
                'renewal_requested' => $quotation->renewal_requested_at !== null,
                'service_order' => $quotation->serviceOrder?->reference,
            ],
            'version' => $this->versionData($version),
            'versions' => $quotation->versions()->get()->map(fn (QuotationVersion $v): array => [
                'version' => $v->version,
                'total' => $v->total,
                'currency' => $v->currency,
                'sent_at' => $v->sent_at?->toIso8601String(),
            ])->all(),
            'approval' => $this->approvalData($version),
            'defaults' => $this->defaults(),
        ]);
    }

    public function update(Request $request, OrderRequest $orderRequest, Quotation $quotation): RedirectResponse
    {
        $this->ensureBelongs($orderRequest, $quotation);

        try {
            $this->quotations->saveDraft($quotation, $this->content($request));
        } catch (LogicException $e) {
            return back()->withErrors(['quotation' => $e->getMessage()]);
        }

        return back()->with('success', 'Draft saved.');
    }

    public function confirmDelivery(Request $request, OrderRequest $orderRequest, Quotation $quotation): RedirectResponse
    {
        $this->ensureBelongs($orderRequest, $quotation);

        try {
            $this->quotations->confirmDelivery($quotation, $request->user('admin'));
        } catch (LogicException $e) {
            return back()->withErrors(['quotation' => $e->getMessage()]);
        }

        return back()->with('success', 'Delivery time confirmed.');
    }

    public function send(Request $request, OrderRequest $orderRequest, Quotation $quotation): RedirectResponse
    {
        $this->ensureBelongs($orderRequest, $quotation);

        $before = $quotation->status;

        try {
            $outcome = $this->quotations->send($quotation, $request->user('admin'));
        } catch (LogicException $e) {
            return back()->withErrors(['quotation' => $e->getMessage()]);
        }

        $quotation->refresh();

        if ($outcome === 'sent') {
            $this->notifications->quotationSent($quotation);
        } elseif ($outcome === 'pending_approval' && $before === Quotation::DRAFT) {
            // only the first time, not on every "check approval" press
            $this->notifications->approvalNeeded($quotation);
        }

        return back()->with('success', match ($outcome) {
            'sent' => 'Quotation sent to the client.',
            'pending_approval' => 'This quotation is over the limits. It is waiting for a Super Admin to approve it.',
            default => 'A Super Admin rejected the approval. The quotation is a draft again.',
        });
    }

    public function revise(OrderRequest $orderRequest, Quotation $quotation): RedirectResponse
    {
        $this->ensureBelongs($orderRequest, $quotation);

        try {
            $version = $this->quotations->revise($quotation);
        } catch (LogicException $e) {
            return back()->withErrors(['quotation' => $e->getMessage()]);
        }

        return back()->with('success', "Version {$version->version} started. The client approves again once you send it.");
    }

    public function wording(Request $request, OrderRequest $orderRequest, Quotation $quotation): RedirectResponse
    {
        $this->ensureBelongs($orderRequest, $quotation);

        $validated = $request->validate([
            'terms' => ['nullable', 'string', 'max:5000'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ]);

        try {
            $this->quotations->updateWording($quotation, $validated);
        } catch (LogicException $e) {
            return back()->withErrors(['quotation' => $e->getMessage()]);
        }

        return back()->with('success', 'Wording updated.');
    }

    /**
     * A Super Admin approves or rejects a quotation that is over the limits.
     */
    public function decide(Request $request, OrderRequest $orderRequest, Quotation $quotation): RedirectResponse
    {
        $this->ensureBelongs($orderRequest, $quotation);

        $validated = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $approval = ApprovalRequest::find($quotation->currentVersion()->approval_request_id);
        /** @var Admin $admin */
        $admin = $request->user('admin');

        if ($approval === null || ! $approval->isPending()) {
            return back()->withErrors(['quotation' => 'Nothing is waiting for approval.']);
        }

        try {
            $validated['decision'] === 'approve'
                ? $this->approvals->approve($approval, $admin, $validated['comment'] ?? null)
                : $this->approvals->reject($approval, $admin, $validated['comment'] ?? null);
        } catch (LogicException) {
            return back()->withErrors(['quotation' => 'You cannot decide this approval.']);
        }

        $this->notifications->approvalDecided($quotation, $validated['decision'] === 'approve', $validated['comment'] ?? null);

        return back()->with('success', $validated['decision'] === 'approve' ? 'Approved. The counselor can now send it.' : 'Rejected.');
    }

    /**
     * @return array<string, mixed>
     */
    private function content(Request $request): array
    {
        return $request->only([
            'currency', 'lines', 'discount_percent', 'vat_rate', 'prices_include_vat',
            'payment_terms', 'terms', 'notes', 'scope', 'assumptions', 'exclusions', 'deliverables_text', 'revisions_included', 'estimated_delivery_days', 'valid_days',
        ]);
    }

    private function ensureBelongs(OrderRequest $orderRequest, Quotation $quotation): void
    {
        abort_unless($quotation->order_request_id === $orderRequest->id, 404);
    }

    /**
     * @return array<string, mixed>
     */
    private function requestSummary(OrderRequest $orderRequest): array
    {
        $orderRequest->loadMissing(['service:id,name', 'company:id,name']);

        return [
            'id' => $orderRequest->id,
            'reference' => $orderRequest->reference,
            'service' => data_get($orderRequest, 'service.name') ?? '—',
            'company' => data_get($orderRequest, 'company.name') ?? '—',
            'summary' => $orderRequest->answerSummary(),
            'quick_response' => (bool) $orderRequest->is_quick_response,
        ];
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
            'discount_percent' => $version->discount_percent,
            'vat_rate' => $version->vat_rate,
            'prices_include_vat' => $version->prices_include_vat,
            'payment_terms' => $version->payment_terms,
            'terms' => $version->terms,
            'notes' => $version->notes,
            'scope' => $version->getAttribute('scope'),
            'assumptions' => $version->getAttribute('assumptions'),
            'exclusions' => $version->getAttribute('exclusions'),
            'deliverables_text' => $version->getAttribute('deliverables_text'),
            'revisions_included' => $version->getAttribute('revisions_included'),
            'estimated_delivery_days' => $version->estimated_delivery_days,
            'delivery_confirmed' => $version->getAttribute('delivery_confirmed_at') === null ? null : 'by '.$version->getAttribute('delivery_confirmed_by_name'),
            'can_confirm_delivery' => auth('admin')->user() !== null && $this->quotations->mayConfirmDelivery(auth('admin')->user()),
            'valid_days' => $version->valid_days,
            'subtotal' => $version->subtotal,
            'discount_amount' => $version->discount_amount,
            'vat_amount' => $version->vat_amount,
            'total' => $version->total,
            'sent_at' => $version->sent_at?->toIso8601String(),
            'valid_until' => $version->valid_until?->toDateString(),
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function approvalData(QuotationVersion $version): ?array
    {
        if ($version->approval_request_id === null) {
            return null;
        }

        $approval = ApprovalRequest::find($version->approval_request_id);

        if ($approval === null) {
            return null;
        }

        $step = $approval->steps()->where('status', ApprovalStep::PENDING)->first();
        /** @var Admin|null $admin */
        $admin = auth('admin')->user();

        return [
            'status' => $approval->status,
            'reason' => $approval->reason,
            'can_decide' => $step !== null && $admin !== null && $this->approvals->canDecide($approval, $step, $admin),
            'decisions' => $approval->steps->filter(fn (ApprovalStep $s): bool => $s->decided_at !== null)->map(fn (ApprovalStep $s): array => [
                'by' => $s->decided_by_name,
                'status' => $s->status,
                'comment' => $s->comment,
                'override' => $s->is_override,
            ])->values()->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function defaults(): array
    {
        return [
            'currencies' => config('quotations.currencies'),
            'vat_rate' => config('quotations.vat_rate'),
            'prices_include_vat' => config('quotations.prices_include_vat'),
            'valid_days' => config('quotations.valid_days'),
            'terms' => config('quotations.terms'),
            'max_discount_percent' => config('quotations.max_discount_percent'),
            'approval_over_amount' => config('quotations.approval_over_amount'),
        ];
    }
}
