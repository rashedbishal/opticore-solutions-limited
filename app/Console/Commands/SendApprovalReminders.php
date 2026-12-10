<?php

namespace App\Console\Commands;

use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Orders\OrderNotifications;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

#[Signature('approvals:remind')]
#[Description('Remind approvers about requests that have been waiting.')]
class SendApprovalReminders extends Command
{
    /** Days a request waits before the first reminder, and between reminders (SA-07: it stays pending). */
    private const DAYS = 2;

    public function handle(ApprovalEngine $approvals, OrderNotifications $notifications): int
    {
        $sent = 0;

        foreach (['pgsql', 'admin'] as $connection) {
            foreach (ApprovalRequest::on($connection)->where('status', ApprovalRequest::PENDING)->where('created_at', '<=', now()->subDays(self::DAYS))->get() as $request) {
                $step = $request->steps()->where('status', ApprovalStep::PENDING)->first();

                if ($step === null || ! Cache::add("approval-reminded:{$request->id}", true, now()->addDays(self::DAYS)->subHour())) {
                    continue;
                }

                foreach ($approvals->eligibleApprovers($request, $step) as $admin) {
                    $notifications->toStaff($admin, 'Still waiting for your approval', 'An approval is waiting', [$request->reason ?? $request->type], 'Open', url('/admin'));
                    $sent++;
                }
            }
        }

        $this->info("Sent {$sent} reminder(s).");

        return self::SUCCESS;
    }
}
