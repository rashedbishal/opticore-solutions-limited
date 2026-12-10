<?php

namespace App\Console\Commands;

use App\Support\Projects\ProjectAlerts;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('projects:send-alerts')]
#[Description('Email staff about tasks due soon or overdue, sub-projects waiting for approval, and overdue projects.')]
class SendProjectAlerts extends Command
{
    public function handle(ProjectAlerts $alerts): int
    {
        $this->info("Sent {$alerts->run()} project alert(s).");

        return self::SUCCESS;
    }
}
