<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CreditNote;
use App\Models\Invoice;
use App\Support\Invoicing\CreditNotes;
use App\Support\Invoicing\Restoration;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * Credit notes and disputes. Gated by the `invoices` permission key.
 */
class CreditNoteController extends Controller
{
    public function __construct(private readonly CreditNotes $notes) {}

    public function store(Request $request, Invoice $invoice): RedirectResponse
    {
        $validated = $request->validate(['amount' => ['required', 'numeric', 'min:0.01', 'decimal:0,2'], 'reason' => ['required', 'string', 'max:500']]);

        $note = $this->notes->create($invoice, (string) $validated['amount'], $validated['reason'], $request->user('admin'));

        return back()->with('success', $note->status === 'applied' ? 'Credit note applied.' : 'Sent to a Super Admin for approval.');
    }

    public function decide(Request $request, CreditNote $creditNote): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean']]);

        $this->notes->decide($creditNote, (bool) $validated['approve'], $request->user('admin'));

        return back()->with('success', 'Done.');
    }

    public function dispute(Request $request, Invoice $invoice, Restoration $restoration): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:500']]);
        $disputed = filled($validated['reason'] ?? null);

        $invoice->forceFill(['disputed_at' => $disputed ? now() : null, 'disputed_reason' => $disputed ? $validated['reason'] : null])->save();

        // A disputed invoice no longer holds a project up.
        if ($disputed) {
            $restoration->check($invoice->service_order_id);
        }

        return back()->with('success', $disputed ? 'Marked as disputed. Reminders are paused.' : 'Dispute closed.');
    }
}
