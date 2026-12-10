<?php

namespace App\Support\Invoicing;

use App\Models\Invoice;
use App\Support\Orders\OrderNotifications;
use Illuminate\Support\Facades\DB;

/**
 * Decides which payment reminder an unpaid invoice is due, and sends it once.
 *
 * If the scheduler missed some days, only the latest reminder that applies is
 * sent; the earlier ones are recorded as skipped so they never go out late.
 */
class InvoiceReminders
{
    public function __construct(private readonly OrderNotifications $notifications) {}

    /**
     * @return string|null The kind sent, or null when nothing was due.
     */
    public function handle(Invoice $invoice): ?string
    {
        if (! in_array($invoice->status, [Invoice::ISSUED, Invoice::PARTIALLY_PAID], true) || $invoice->due_on === null) {
            return null;
        }

        // Positive: days past the due date. Negative: days still to go.
        $offset = (int) $invoice->due_on->startOfDay()->diffInDays(now()->startOfDay(), false);

        $handled = DB::table('invoice_reminders')->where('invoice_id', $invoice->id)->pluck('kind')->all();

        $applicable = collect(config('invoicing.reminders'))
            ->filter(fn (int $day, string $kind): bool => $day <= $offset && ! in_array($kind, $handled, true))
            ->sort();

        if ($applicable->isEmpty()) {
            return null;
        }

        $latest = $applicable->keys()->last();

        DB::transaction(function () use ($invoice, $applicable, $latest): void {
            foreach ($applicable->keys() as $kind) {
                DB::table('invoice_reminders')->insertOrIgnore([
                    'invoice_id' => $invoice->id,
                    'kind' => $kind,
                    'sent' => $kind === $latest,
                    'handled_at' => now(),
                ]);
            }
        });

        $this->notifications->invoiceReminder($invoice, $latest, $offset);

        return $latest;
    }
}
