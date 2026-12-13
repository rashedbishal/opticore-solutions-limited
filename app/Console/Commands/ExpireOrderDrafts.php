<?php

namespace App\Console\Commands;

use App\Mail\OrderDraftReminderMail;
use App\Models\OrderDraft;
use App\Support\Clients\ClientFeatures;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

#[Signature('orders:expire-drafts')]
#[Description('Remind clients about order drafts about to expire (days 23 and 29) and move expired drafts to the recycle bin.')]
class ExpireOrderDrafts extends Command
{
    /** Reminder day => column that records it was sent. */
    private const REMINDERS = [23 => 'reminded_day_23_at', 29 => 'reminded_day_29_at'];

    public function handle(): int
    {
        $reminded = 0;

        foreach (self::REMINDERS as $day => $column) {
            if (! in_array($day, (array) config('orders.draft_reminder_days'), true)) {
                continue;
            }

            OrderDraft::query()
                ->with(['company.owner', 'service'])
                ->whereNull($column)
                ->whereNull('parent_draft_id')
                ->where('expires_at', '>', now())
                ->where('last_saved_at', '<=', now()->subDays($day))
                ->each(function (OrderDraft $draft) use ($column, &$reminded): void {
                    $owner = $draft->company->owner;

                    if ($owner !== null) {
                        if (ClientFeatures::off($owner->company_id, 'ordering')) {
                            return;
                        }

                        Mail::to($owner->email)->queue(new OrderDraftReminderMail(
                            recipientName: $owner->name,
                            serviceName: $draft->service->name,
                            daysLeft: max(1, (int) ceil(now()->diffInDays($draft->expires_at, false))),
                            url: route('order-drafts.show', $draft),
                        ));
                        $reminded++;
                    }

                    $draft->forceFill([$column => now()])->save();
                });
        }

        $expired = OrderDraft::query()->where('expires_at', '<=', now())->get();
        $expired->each->delete();

        $this->info("Reminded {$reminded}, moved {$expired->count()} expired draft(s) to the recycle bin.");

        return self::SUCCESS;
    }
}
