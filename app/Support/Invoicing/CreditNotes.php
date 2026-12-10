<?php

namespace App\Support\Invoicing;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\CreditNote;
use App\Models\Invoice;
use App\Support\AgencySettings;
use App\Support\Approvals\ApprovalEngine;
use App\Support\DocumentNumbers;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Credit notes take money off an unpaid invoice. Small ones apply at once;
 * larger ones wait for a Super Admin.
 */
class CreditNotes
{
    public function __construct(private readonly ApprovalEngine $approvals, private readonly Restoration $restoration) {}

    public function create(Invoice $invoice, string $amount, string $reason, Admin $by): CreditNote
    {
        $this->ensureFits($invoice, $amount);

        $note = CreditNote::create(['invoice_id' => $invoice->id, 'company_id' => $invoice->company_id, 'amount' => $amount, 'reason' => $reason, 'status' => 'pending', 'created_by_name' => $by->name]);

        if (BigDecimal::of($amount)->isGreaterThan(AgencySettings::int('invoicing.credit_approval_over'))) {
            $approval = $this->approvals->request($note, 'credit_note', $by, ['super_admin'], "Credit {$amount} {$invoice->currency} on {$invoice->reference}: {$reason}");
            $note->update(['approval_request_id' => $approval->id]);

            return $note;
        }

        return $this->apply($note);
    }

    public function decide(CreditNote $note, bool $approve, Admin $by): void
    {
        $approval = ApprovalRequest::query()->find($note->approval_request_id);
        $step = $approval?->steps()->where('status', 'pending')->first();

        if ($note->status !== 'pending' || $approval === null || $step === null || ! $this->approvals->canDecide($approval, $step, $by)) {
            throw ValidationException::withMessages(['amount' => 'You cannot decide this credit note.']);
        }

        $approve ? $this->approvals->approve($approval, $by) : $this->approvals->reject($approval, $by);

        match ($approval->refresh()->status) {
            ApprovalRequest::APPROVED => $this->apply($note),
            ApprovalRequest::REJECTED => $note->update(['status' => 'rejected']),
            default => null,
        };
    }

    private function apply(CreditNote $note): CreditNote
    {
        return DB::transaction(function () use ($note): CreditNote {
            $invoice = Invoice::withoutGlobalScopes()->lockForUpdate()->findOrFail($note->invoice_id);
            $this->ensureFits($invoice, $note->amount);

            $credited = BigDecimal::of($invoice->credited_amount ?? '0')->plus($note->amount)->toScale(2);
            $invoice->forceFill(['credited_amount' => (string) $credited]);

            if (BigDecimal::of($invoice->outstanding())->isZero()) {
                $invoice->forceFill(['status' => Invoice::PAID, 'paid_at' => now()]);
            }

            $invoice->save();
            $note->update(['status' => 'applied', 'reference' => DocumentNumbers::nextInSeries('CN')]);
            DB::afterCommit(fn () => $this->restoration->check($invoice->service_order_id));

            return $note;
        });
    }

    private function ensureFits(Invoice $invoice, string $amount): void
    {
        if (! in_array($invoice->status, [Invoice::ISSUED, Invoice::PARTIALLY_PAID], true)) {
            throw ValidationException::withMessages(['amount' => 'A credit note applies to an issued invoice that is not yet paid.']);
        }

        if (BigDecimal::of($amount)->isLessThanOrEqualTo(0) || BigDecimal::of($amount)->isGreaterThan($invoice->outstanding())) {
            throw ValidationException::withMessages(['amount' => "Enter an amount up to {$invoice->outstanding()}."]);
        }
    }
}
