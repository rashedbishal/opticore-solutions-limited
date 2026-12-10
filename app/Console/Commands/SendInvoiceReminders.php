<?php

namespace App\Console\Commands;

use App\Models\Invoice;
use App\Models\ServiceOrder;
use App\Support\Invoicing\InvoiceReminders;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('invoices:send-reminders')]
#[Description('Email clients a payment reminder before, on and after the due date of unpaid invoices.')]
class SendInvoiceReminders extends Command
{
    public function handle(InvoiceReminders $reminders): int
    {
        $sent = 0;

        Invoice::withoutGlobalScopes()
            ->whereIn('status', [Invoice::ISSUED, Invoice::PARTIALLY_PAID])
            ->whereNotNull('due_on')
            ->whereNull('disputed_at')
            // Nobody is chased for money on a cancelled order.
            ->whereNotIn('service_order_id', ServiceOrder::withoutGlobalScopes()->whereNotNull('cancelled_at')->select('id'))
            ->each(function (Invoice $invoice) use ($reminders, &$sent): void {
                if ($reminders->handle($invoice) !== null) {
                    $sent++;
                }
            });

        $this->info("Sent {$sent} invoice reminder(s).");

        return self::SUCCESS;
    }
}
