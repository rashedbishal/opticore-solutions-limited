<?php

namespace App\Support\Quotations;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\Employee;
use App\Models\OrderRequest;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\QuotationVersion;
use App\Models\ServiceOrder;
use App\Models\TermsVersion;
use App\Models\User;
use App\Support\Approvals\ApprovalEngine;
use App\Support\DocumentNumbers;
use App\Support\Invoicing\Invoices;
use App\Support\Orders\OrderNotifications;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use LogicException;

/**
 * The quotation workflow: a counselor writes it, it may need a Super Admin's
 * approval before it goes out, the client approves or rejects the whole thing,
 * and approval creates the ServiceOrder.
 *
 * Decisions encoded here (Tier 1 QUO-*): any price change after sending is a new
 * version the client approves again (only the wording may change in place);
 * a discount or total above the limits needs approval before sending; a
 * quotation is valid for a set number of days and then expires; the client
 * accepts or rejects it as a whole.
 */
class Quotations
{
    public function __construct(
        private readonly ApprovalEngine $approvals,
        private readonly Invoices $invoices,
    ) {}

    /**
     * @param  array<string, mixed>  $content
     */
    public function create(OrderRequest $request, Admin $counselor, array $content): Quotation
    {
        $validated = $this->validateContent($content);

        return DB::transaction(function () use ($request, $counselor, $validated): Quotation {
            /** @var Quotation $quotation */
            $quotation = DocumentNumbers::create(Quotation::class, 'QT', [
                'company_id' => $request->company_id,
                'order_request_id' => $request->id,
                'current_version' => 1,
                'status' => Quotation::DRAFT,
                'created_by_admin_id' => $counselor->getKey(),
                'created_by_name' => $counselor->name,
            ]);

            $quotation->versions()->create($this->versionAttributes($validated) + ['version' => 1]);

            return $quotation;
        });
    }

    /**
     * Edit the version that has not been sent yet.
     *
     * @param  array<string, mixed>  $content
     */
    public function saveDraft(Quotation $quotation, array $content): QuotationVersion
    {
        if ($quotation->status !== Quotation::DRAFT) {
            throw new LogicException('Only a draft quotation can be edited. Make a new version first.');
        }

        $version = $quotation->currentVersion();
        $before = $version->estimated_delivery_days;
        $version->update($this->versionAttributes($this->validateContent($content)));

        // A changed delivery time is a new promise: it has to be confirmed again (QUO-20).
        if ($version->estimated_delivery_days !== $before) {
            $version->update(['delivery_confirmed_at' => null, 'delivery_confirmed_by_name' => null]);

            if ($version->estimated_delivery_days !== null) {
                Admin::query()->whereNull('disabled_at')->where(fn ($q) => $q->where('is_super_admin', true)->orWhere('full_access', true))->get()
                    ->each(fn (Admin $a) => app(OrderNotifications::class)->toStaff($a, "Delivery time to confirm: {$quotation->reference}", 'A delivery time is waiting', ["{$quotation->created_by_name} proposed {$version->estimated_delivery_days} days on {$quotation->reference}. A Team Leader, project manager or Super Admin must confirm it before it is sent."], 'Open the quotation', route('admin.order-requests.quotations.show', [$quotation->order_request_id, $quotation])));
            }
        }

        return $version->refresh();
    }

    /**
     * Send it to the client, or ask for approval first when it is over the limits.
     *
     * @return 'sent'|'pending_approval'|'approval_rejected'
     */
    public function send(Quotation $quotation, Admin $sender): string
    {
        if (! in_array($quotation->status, [Quotation::DRAFT, Quotation::PENDING_APPROVAL], true)) {
            throw new LogicException('This quotation is not waiting to be sent.');
        }

        $version = $quotation->currentVersion();

        // The promised time must have been confirmed by the people who deliver (QUO-20).
        if ($version->estimated_delivery_days !== null && $version->getAttribute('delivery_confirmed_at') === null) {
            throw new LogicException('A Team Leader or project manager must confirm the delivery time before this is sent.');
        }

        if ($quotation->status === Quotation::PENDING_APPROVAL) {
            $approval = ApprovalRequest::find($version->approval_request_id);

            return match ($approval?->status) {
                ApprovalRequest::APPROVED => $this->markSent($quotation, $version),
                ApprovalRequest::REJECTED => $this->backToDraft($quotation, $version),
                default => 'pending_approval',
            };
        }

        if (! $this->requiresApproval($version)) {
            return $this->markSent($quotation, $version);
        }

        $approval = $this->approvals->request(
            $version,
            'quotation',
            $sender,
            ['super_admin'],
            "Quotation {$quotation->reference} v{$version->version}: discount {$version->discount_percent}%, total {$version->total} {$version->currency}",
        );

        $version->update(['approval_request_id' => $approval->id]);
        $quotation->update(['status' => Quotation::PENDING_APPROVAL]);

        return 'pending_approval';
    }

    public function requiresApproval(QuotationVersion $version): bool
    {
        $overAmount = config('quotations.approval_over_amount')[$version->currency] ?? null;

        return (float) $version->discount_percent > (float) config('quotations.max_discount_percent')
            || ($overAmount !== null && (float) $version->total > (float) $overAmount);
    }

    /**
     * Start a new version from a sent, rejected or expired quotation. The old
     * version stays as it was sent; its client link stops working.
     */
    public function revise(Quotation $quotation): QuotationVersion
    {
        if (! in_array($quotation->status, [Quotation::SENT, Quotation::REJECTED, Quotation::EXPIRED], true)) {
            throw new LogicException('Only a sent, rejected or expired quotation can get a new version.');
        }

        return DB::transaction(function () use ($quotation): QuotationVersion {
            $current = $quotation->currentVersion();
            $next = $quotation->versions()->create(
                collect($current->getAttributes())
                    ->except(['id', 'version', 'sent_at', 'valid_until', 'approval_request_id', 'created_at', 'updated_at'])
                    ->map(fn ($value, $key) => in_array($key, ['lines', 'payment_terms'], true) ? json_decode((string) $value, true) : $value)
                    ->all() + ['version' => $current->version + 1],
            );

            $quotation->update([
                'current_version' => $next->version,
                'status' => Quotation::DRAFT,
                'renewal_requested_at' => null,
                'rejection_reason' => null,
                'decided_at' => null,
            ]);

            return $next;
        });
    }

    /**
     * Fix wording on a sent version without a new version (Tier 1 QUO-14 B):
     * only the terms and notes. Anything else makes a new version.
     *
     * @param  array{terms?: string|null, notes?: string|null}  $wording
     */
    public function updateWording(Quotation $quotation, array $wording): QuotationVersion
    {
        if ($quotation->status !== Quotation::SENT) {
            throw new LogicException('Only a sent quotation can have its wording corrected in place.');
        }

        $version = $quotation->currentVersion();
        $version->update(array_intersect_key($wording, ['terms' => 1, 'notes' => 1]));

        return $version->refresh();
    }

    /**
     * The client approves the whole quotation. Records who, when, from where and
     * which version, and creates the ServiceOrder.
     */
    public function approve(Quotation $quotation, User $user, ?string $ip, ?string $userAgent): ServiceOrder
    {
        // Outside the transaction, so an expiry found here is saved even though
        // the approval itself is refused.
        $this->openVersionOrFail($quotation->refresh());

        return DB::transaction(function () use ($quotation, $user, $ip, $userAgent): ServiceOrder {
            // Lock the row so two approvals at once cannot both create an order.
            Quotation::withoutGlobalScopes()->whereKey($quotation->getKey())->lockForUpdate()->first();
            $quotation->refresh();
            $version = $this->openVersionOrFail($quotation);

            $quotation->update([
                'status' => Quotation::APPROVED,
                'approved_version_id' => $version->id,
                'decided_by_user_id' => $user->id,
                'decided_at' => now(),
                'decided_ip' => $ip,
                'decided_user_agent' => $userAgent === null ? null : mb_substr($userAgent, 0, 255),
            ]);

            /** @var ServiceOrder $order */
            $order = DocumentNumbers::create(ServiceOrder::class, 'SO', [
                'company_id' => $quotation->company_id,
                'quotation_id' => $quotation->id,
                'quotation_version_id' => $version->id,
                'order_request_id' => $quotation->order_request_id,
                'currency' => $version->currency,
                'total' => $version->total,
                'payment_terms' => $version->payment_terms,
                'status' => 'confirmed',
            ]);

            // Draft invoices for each step of the payment schedule; staff issue them.
            $this->invoices->createForOrder($order, $version);

            return $order;
        });
    }

    public function reject(Quotation $quotation, User $user, ?string $reason, ?string $ip, ?string $userAgent): Quotation
    {
        $this->openVersionOrFail($quotation);

        $quotation->update([
            'status' => Quotation::REJECTED,
            'rejection_reason' => $reason,
            'decided_by_user_id' => $user->id,
            'decided_at' => now(),
            'decided_ip' => $ip,
            'decided_user_agent' => $userAgent === null ? null : mb_substr($userAgent, 0, 255),
        ]);

        return $quotation;
    }

    /**
     * An expired quotation can be asked to be renewed (Tier 1 QUO-15 A); the
     * counselor then issues a new version.
     */
    public function requestRenewal(Quotation $quotation): Quotation
    {
        if ($quotation->status !== Quotation::EXPIRED) {
            throw new LogicException('Only an expired quotation can be renewed.');
        }

        $quotation->update(['renewal_requested_at' => now()]);

        return $quotation;
    }

    /**
     * Mark sent quotations whose validity ended. Returns how many.
     */
    public function expireOverdue(): int
    {
        $count = 0;

        Quotation::withoutGlobalScopes()->where('status', Quotation::SENT)->each(function (Quotation $quotation) use (&$count): void {
            $until = $quotation->currentVersion()->valid_until;

            if ($until !== null && $until->endOfDay()->isPast()) {
                $quotation->update(['status' => Quotation::EXPIRED]);
                $count++;
            }
        });

        return $count;
    }

    /**
     * Whether this person may confirm a delivery time: a Team Leader, a
     * project manager, or a Super Admin.
     */
    public function mayConfirmDelivery(Admin $admin): bool
    {
        if ($admin->is_super_admin || $admin->full_access) {
            return true;
        }

        $employee = Employee::query()->where('admin_id', $admin->getKey())->first();

        return $employee !== null && ($employee->isTeamLeader() || Project::withoutGlobalScopes()->where('pm_employee_id', $employee->id)->exists());
    }

    public function confirmDelivery(Quotation $quotation, Admin $by): void
    {
        $version = $quotation->currentVersion();

        if ($version->estimated_delivery_days === null || ! $this->mayConfirmDelivery($by)) {
            throw new LogicException('Only a Team Leader or project manager can confirm a delivery time.');
        }

        $version->update(['delivery_confirmed_at' => now(), 'delivery_confirmed_by_name' => $by->name]);
    }

    private function markSent(Quotation $quotation, QuotationVersion $version): string
    {
        $version->update([
            // The general terms current today stay with this quotation (QUO-19).
            'terms_version_id' => TermsVersion::query()->orderByDesc('version')->value('id'),
            'sent_at' => now(),
            'valid_until' => now()->addDays($version->valid_days)->toDateString(),
        ]);
        $quotation->update(['status' => Quotation::SENT]);

        return 'sent';
    }

    private function backToDraft(Quotation $quotation, QuotationVersion $version): string
    {
        $version->update(['approval_request_id' => null]);
        $quotation->update(['status' => Quotation::DRAFT]);

        return 'approval_rejected';
    }

    /**
     * The current version, if the client can still decide on it.
     */
    private function openVersionOrFail(Quotation $quotation): QuotationVersion
    {
        if ($quotation->status !== Quotation::SENT) {
            throw new LogicException('This quotation is not open for a decision.');
        }

        $version = $quotation->currentVersion();

        if ($version->valid_until === null || $version->valid_until->endOfDay()->isPast()) {
            $quotation->update(['status' => Quotation::EXPIRED]);

            throw new LogicException('This quotation has expired.');
        }

        return $version;
    }

    /**
     * @param  array<string, mixed>  $content
     * @return array<string, mixed>
     */
    private function validateContent(array $content): array
    {
        $payment = $content['payment_terms'] ?? [['label' => 'Full payment on approval', 'percent' => 100]];
        $content['payment_terms'] = $payment;

        $validator = Validator::make($content, [
            'currency' => ['required', 'in:'.implode(',', config('quotations.currencies'))],
            'lines' => ['required', 'array', 'min:1', 'max:100'],
            'lines.*.description' => ['required', 'string', 'max:500'],
            'lines.*.quantity' => ['required', 'numeric', 'gt:0', 'max:1000000'],
            'lines.*.unit_price' => ['required', 'numeric', 'min:0', 'max:1000000000'],
            'discount_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'vat_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'prices_include_vat' => ['nullable', 'boolean'],
            'payment_terms' => ['required', 'array', 'min:1', 'max:12'],
            'payment_terms.*.label' => ['required', 'string', 'max:100'],
            'payment_terms.*.percent' => ['required', 'numeric', 'gt:0', 'max:100'],
            // Days from issuing the invoice to the due date; empty uses the usual number (QUO-22).
            'payment_terms.*.due_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'terms' => ['nullable', 'string', 'max:5000'],
            'notes' => ['nullable', 'string', 'max:5000'],
            'scope' => ['nullable', 'string', 'max:5000'],
            'assumptions' => ['nullable', 'string', 'max:5000'],
            'exclusions' => ['nullable', 'string', 'max:5000'],
            'deliverables_text' => ['nullable', 'string', 'max:5000'],
            'revisions_included' => ['nullable', 'integer', 'between:0,50'],
            'estimated_delivery_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
            'valid_days' => ['nullable', 'integer', 'min:1', 'max:365'],
        ]);

        $validator->after(function ($validator) use ($payment): void {
            $sum = array_sum(array_map(fn ($term) => (float) ($term['percent'] ?? 0), is_array($payment) ? $payment : []));

            if (abs($sum - 100) > 0.001) {
                $validator->errors()->add('payment_terms', 'The payment schedule must add up to 100%.');
            }
        });

        if ($validator->fails()) {
            throw new ValidationException($validator);
        }

        return $validator->validated();
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    private function versionAttributes(array $validated): array
    {
        $discount = $validated['discount_percent'] ?? 0;
        $vatRate = $validated['vat_rate'] ?? config('quotations.vat_rate');
        $inclusive = (bool) ($validated['prices_include_vat'] ?? config('quotations.prices_include_vat'));
        $totals = QuotationTotals::calculate($validated['lines'], $discount, $vatRate, $inclusive);

        return [
            'currency' => $validated['currency'],
            'vat_rate' => $vatRate,
            'prices_include_vat' => $inclusive,
            'discount_percent' => $discount,
            'lines' => $totals['lines'],
            'subtotal' => $totals['subtotal'],
            'discount_amount' => $totals['discount_amount'],
            'vat_amount' => $totals['vat_amount'],
            'total' => $totals['total'],
            'payment_terms' => array_values($validated['payment_terms']),
            'terms' => $validated['terms'] ?? config('quotations.terms'),
            'notes' => $validated['notes'] ?? null,
            'scope' => $validated['scope'] ?? null,
            'assumptions' => $validated['assumptions'] ?? null,
            'exclusions' => $validated['exclusions'] ?? null,
            'deliverables_text' => $validated['deliverables_text'] ?? null,
            'revisions_included' => $validated['revisions_included'] ?? null,
            'estimated_delivery_days' => $validated['estimated_delivery_days'] ?? null,
            'valid_days' => $validated['valid_days'] ?? config('quotations.valid_days'),
        ];
    }
}
