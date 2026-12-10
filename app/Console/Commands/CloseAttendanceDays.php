<?php

namespace App\Console\Commands;

use App\Support\Attendance\AttendanceClock;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('attendance:close-days')]
#[Description('End the working day at the office end time for anyone who forgot to press end work.')]
class CloseAttendanceDays extends Command
{
    public function handle(AttendanceClock $clock): int
    {
        $this->info("Closed {$clock->closeForgotten()} working day(s).");

        return self::SUCCESS;
    }
}
