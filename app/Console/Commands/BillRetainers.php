<?php

namespace App\Console\Commands;

use App\Support\Invoicing\Retainers;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('retainers:bill {period? : A month like 2026-12; this month if left out}')]
#[Description('Make this month\'s draft invoices for monthly retainers (QUO-23).')]
class BillRetainers extends Command
{
    public function handle(Retainers $retainers): int
    {
        $this->info($retainers->run($this->argument('period')).' retainer(s) billed.');

        return self::SUCCESS;
    }
}
