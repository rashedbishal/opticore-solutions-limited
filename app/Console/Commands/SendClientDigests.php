<?php

namespace App\Console\Commands;

use App\Mail\OrderFlowMail;
use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

#[Signature('clients:send-digests')]
#[Description('Send one summary email to clients who chose a daily digest.')]
class SendClientDigests extends Command
{
    public function handle(): int
    {
        $sent = 0;

        foreach (DB::table('client_notices')->orderBy('id')->get()->groupBy('user_id') as $userId => $notices) {
            $user = User::query()->find($userId);

            if ($user !== null) {
                Mail::to($user->email)->queue(new OrderFlowMail(
                    "Your daily summary ({$notices->count()})",
                    $user->name,
                    'Your daily summary',
                    $notices->take(50)->pluck('title')->all(),
                    'Open my account',
                    url('/orders'),
                ));
                $sent++;
            }

            DB::table('client_notices')->whereIn('id', $notices->pluck('id'))->delete();
        }

        $this->info("Sent {$sent} digest(s).");

        return self::SUCCESS;
    }
}
