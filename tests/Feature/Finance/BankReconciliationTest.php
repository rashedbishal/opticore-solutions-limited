<?php

use App\Models\BankStatementLine;
use App\Support\Finance\BankReconciliation;
use App\Support\Finance\Ledger;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->bank = app(BankReconciliation::class);
});

function csv(string $body): string
{
    $path = tempnam(sys_get_temp_dir(), 'bank');
    file_put_contents($path, $body);

    return $path;
}

/** A bank-in entry on the books: money in is a debit to the bank account. */
function bankEntry(string $date, string $amount): int
{
    $entry = app(Ledger::class)->post($date, 'Client payment', [['account' => 'bank', 'debit' => $amount], ['account' => 'income', 'credit' => $amount]], null, 'Test');

    return (int) $entry->lines->firstWhere('debit', $amount.'.00')->id;
}

describe('importing a statement', function () {
    it('reads rows with or without a header, in either date style', function () {
        $result = $this->bank->import(csv("date,description,amount\n2026-03-10,Client A,5000\n11/03/2026,Fee,-120.50\n"));

        expect($result)->toBe(['added' => 2, 'repeated' => 0])
            ->and(BankStatementLine::query()->orderBy('posted_on')->pluck('amount')->all())->toBe(['5000.00', '-120.50']);
    });

    it('allows thousands separators and a byte-order mark', function () {
        $this->bank->import(csv("\u{FEFF}2026-03-10,Big one,\"1,250,000.00\"\n"));

        expect(BankStatementLine::query()->value('amount'))->toBe('1250000.00');
    });

    it('skips the same file imported again, but keeps two real identical payments in one file', function () {
        $file = "2026-03-10,Fee,-100\n2026-03-10,Fee,-100\n";

        expect($this->bank->import(csv($file)))->toBe(['added' => 2, 'repeated' => 0])
            ->and($this->bank->import(csv($file)))->toBe(['added' => 0, 'repeated' => 2])
            ->and(BankStatementLine::query()->count())->toBe(2);
    });

    it('refuses a row it cannot read and imports nothing from the file', function (string $row) {
        expect(fn () => $this->bank->import(csv("2026-03-10,Ok,100\n{$row}\n")))->toThrow(ValidationException::class)
            ->and(BankStatementLine::query()->count())->toBe(0);
    })->with(['03/10/26,Bad date,5', '2026-02-30,Impossible,5', '2026-03-10,Bad amount,abc', '2026-03-10,Too many decimals,1.234']);

    it('ignores blank lines', function () {
        expect($this->bank->import(csv("\n2026-03-10,Fee,-5\n\n"))['added'])->toBe(1);
    });
});

describe('matching to the books', function () {
    it('matches a statement row to the book entry with the same amount a few days apart', function () {
        $line = bankEntry('2026-03-10', '5000');
        $this->bank->import(csv("2026-03-12,Client A,5000\n"));

        expect($this->bank->autoMatch())->toBe(1)->and(BankStatementLine::query()->value('journal_line_id'))->toBe($line);
    });

    it('leaves a row alone when the amount differs or the dates are too far apart', function () {
        bankEntry('2026-03-10', '5000');
        $this->bank->import(csv("2026-03-12,Other,4999\n2026-04-20,Late,5000\n"));

        expect($this->bank->autoMatch())->toBe(0);
    });

    it('leaves a doubtful row for a person when two book entries fit', function () {
        bankEntry('2026-03-10', '5000');
        bankEntry('2026-03-11', '5000');
        $this->bank->import(csv("2026-03-11,Client,5000\n"));

        expect($this->bank->autoMatch())->toBe(0);
    });

    it('uses each book entry once', function () {
        bankEntry('2026-03-10', '5000');
        $this->bank->import(csv("2026-03-10,One,5000\n2026-03-11,Two,5000\n"));

        expect($this->bank->autoMatch())->toBe(1);
    });

    it('lets a person match by hand, only to an open entry of the same amount', function () {
        $line = bankEntry('2026-03-10', '5000');
        $other = bankEntry('2026-03-10', '300');
        $this->bank->import(csv("2026-03-30,Delayed,5000\n"));
        $row = BankStatementLine::query()->firstOrFail();

        expect(fn () => $this->bank->match($row, $other))->toThrow(ValidationException::class);

        $this->bank->match($row, $line);

        expect($row->refresh()->journal_line_id)->toBe($line)
            ->and(fn () => $this->bank->match($row, $line))->toThrow(ValidationException::class)
            ->and($this->bank->openBookLines()->pluck('id')->all())->toBe([$other]);
    });
});
