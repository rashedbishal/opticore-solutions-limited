<?php

namespace App\Console\Commands;

use App\Support\Finance\BookKeeping;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('books:post')]
#[Description('Post payments, expenses, bills, petty cash and payroll that are not in the books yet.')]
class PostBooks extends Command
{
    public function handle(BookKeeping $books): int
    {
        $result = $books->sync();
        $this->info("Posted {$result['posted']} entries; {$result['skipped_foreign']} foreign-currency payment(s) left for manual entry.");

        return self::SUCCESS;
    }
}
