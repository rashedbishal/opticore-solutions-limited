<?php

namespace App\Console\Commands;

use App\Support\Staff\HrReminders;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('hr:send-reminders')]
#[Description('Email HR about contracts and probation periods that are about to end.')]
class SendHrReminders extends Command
{
    public function handle(HrReminders $reminders): int
    {
        $this->info("Sent {$reminders->run()} HR reminder(s).");

        return self::SUCCESS;
    }
}
