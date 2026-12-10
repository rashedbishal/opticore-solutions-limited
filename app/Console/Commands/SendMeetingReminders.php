<?php

namespace App\Console\Commands;

use App\Support\Meetings\Meetings;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('meetings:send-reminders')]
#[Description('Email attendees about meetings starting within the next day.')]
class SendMeetingReminders extends Command
{
    public function handle(Meetings $meetings): int
    {
        $this->info("Reminded for {$meetings->sendReminders()} meeting(s).");

        return self::SUCCESS;
    }
}
