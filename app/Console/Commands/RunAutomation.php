<?php

namespace App\Console\Commands;

use App\Support\Automation\Automation;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('automation:run')]
#[Description('Run the approved automation rules.')]
class RunAutomation extends Command
{
    public function handle(Automation $automation): int
    {
        $this->info("Acted on {$automation->run()} record(s).");

        return self::SUCCESS;
    }
}
