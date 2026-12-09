<?php

namespace App\Console\Commands;

use App\Support\Quotations\Quotations;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('quotations:expire')]
#[Description('Mark sent quotations whose validity has ended as expired.')]
class ExpireQuotations extends Command
{
    public function handle(Quotations $quotations): int
    {
        $this->info('Expired '.$quotations->expireOverdue().' quotation(s).');

        return self::SUCCESS;
    }
}
