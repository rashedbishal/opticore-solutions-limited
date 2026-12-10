<?php

namespace App\Console\Commands;

use App\Mail\OrderFlowMail;
use App\Models\Admin;
use App\Models\StaffNotice;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

#[Signature('staff:send-digests')]
#[Description('Send one summary email to staff who chose a daily digest.')]
class SendStaffDigests extends Command
{
    public function handle(): int
    {
        $sent = 0;

        foreach (StaffNotice::query()->where('held_for_digest', true)->orderBy('id')->get()->groupBy('admin_id') as $adminId => $notices) {
            $admin = Admin::query()->whereNull('disabled_at')->find($adminId);

            if ($admin !== null) {
                Mail::to($admin->email)->queue(new OrderFlowMail(
                    "Your daily summary ({$notices->count()})",
                    $admin->name,
                    'Your daily summary',
                    $notices->take(50)->pluck('title')->all(),
                    'Open my alerts',
                    route('staff.alerts'),
                ));
                $sent++;
            }

            StaffNotice::query()->whereIn('id', $notices->pluck('id'))->update(['held_for_digest' => false]);
        }

        $this->info("Sent {$sent} digest(s).");

        return self::SUCCESS;
    }
}
