<?php

namespace App\Support\Finance;

use App\Models\BankStatementLine;
use App\Models\LedgerAccount;
use Brick\Math\BigDecimal;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Matching the bank's statement with the Bank account in the books (FIN-14).
 */
class BankReconciliation
{
    /** How far apart the bank date and the book date may be for an automatic match. */
    private const DAYS = 5;

    /**
     * Reads a CSV with the columns date, description, amount (money out is
     * negative), with or without a header row.
     *
     * @return array{added: int, repeated: int}
     */
    public function import(string $path): array
    {
        $handle = fopen($path, 'r');
        $rows = [];
        $number = 0;

        while (($cells = fgetcsv($handle, escape: '\\')) !== false) {
            $number++;

            if (count($cells) < 3 || trim(implode('', $cells)) === '') {
                continue;
            }

            [$date, $description, $amount] = [trim((string) $cells[0], " \t\u{FEFF}"), trim((string) $cells[1]), str_replace([',', ' '], '', (string) $cells[2])];

            if ($number === 1 && ! is_numeric($amount)) {
                continue; // header
            }

            // Only unambiguous dates: 2026-12-31 or 31/12/2026.
            $format = match (true) {
                preg_match('/^\d{4}-\d{2}-\d{2}$/', $date) === 1 => '!Y-m-d',
                preg_match('#^\d{1,2}/\d{1,2}/\d{4}$#', $date) === 1 => '!d/m/Y',
                default => null,
            };

            try {
                $parsed = $format === null ? null : Carbon::createFromFormat($format, $date);
                // 2026-02-30 would quietly become 2 March: only real dates count.
                $day = $parsed !== null && $parsed->format(ltrim($format, '!')) === $date || ($parsed !== null && $format === '!d/m/Y' && $parsed->format('j/n/Y') === ltrim(preg_replace('#(^|/)0#', '$1', $date), '0')) ? $parsed->toDateString() : null;
            } catch (Throwable) {
                $day = null;
            }

            if ($day === null || preg_match('/^-?\d+(\.\d{1,2})?$/', $amount) !== 1) {
                fclose($handle);

                throw ValidationException::withMessages(['file' => "Row {$number} is not readable. Use date (2026-12-31 or 31/12/2026), description, amount."]);
            }

            $rows[] = ['posted_on' => $day, 'description' => mb_substr($description, 0, 255), 'amount' => (string) BigDecimal::of($amount)->toScale(2)];
        }

        fclose($handle);

        $seen = [];
        $added = 0;

        DB::transaction(function () use ($rows, &$seen, &$added): void {
            foreach ($rows as $row) {
                $base = implode('|', $row);
                // Two identical payments on one day are both real, so count the repeats.
                $seen[$base] = ($seen[$base] ?? 0) + 1;

                $added += DB::table('bank_statement_lines')->insertOrIgnore($row + [
                    'fingerprint' => hash('sha256', "{$base}|{$seen[$base]}"),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        });

        return ['added' => $added, 'repeated' => count($rows) - $added];
    }

    /**
     * Bank lines in the books that no statement row is matched to yet. Money in
     * is positive, like the statement.
     *
     * @return Collection<int, object{id: int, entry_on: string, reference: string, description: string, amount: string}>
     */
    public function openBookLines(): Collection
    {
        $bank = LedgerAccount::query()->where('system_key', 'bank')->value('id');

        return DB::table('journal_lines')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->leftJoin('bank_statement_lines', 'bank_statement_lines.journal_line_id', '=', 'journal_lines.id')
            ->where('journal_lines.ledger_account_id', $bank)
            ->whereNull('bank_statement_lines.id')
            ->orderBy('journal_entries.entry_on')
            ->get(['journal_lines.id', 'journal_entries.entry_on', 'journal_entries.reference', 'journal_entries.description', DB::raw('journal_lines.debit - journal_lines.credit as amount')]);
    }

    /**
     * Match rows where exactly one open book line has the same amount close by.
     * Anything doubtful is left for a person.
     */
    public function autoMatch(): int
    {
        $open = $this->openBookLines();
        $matched = 0;

        foreach (BankStatementLine::query()->whereNull('journal_line_id')->orderBy('posted_on')->get() as $row) {
            $candidates = $open->filter(fn (object $line): bool => BigDecimal::of($line->amount)->isEqualTo($row->amount)
                && abs(Carbon::parse($line->entry_on)->diffInDays($row->posted_on)) <= self::DAYS);

            if ($candidates->count() === 1) {
                $line = $candidates->first();
                $row->update(['journal_line_id' => $line->id]);
                $open = $open->reject(fn (object $l): bool => $l->id === $line->id);
                $matched++;
            }
        }

        return $matched;
    }

    public function match(BankStatementLine $row, int $journalLineId): void
    {
        $line = $this->openBookLines()->firstWhere('id', $journalLineId);

        if ($row->journal_line_id !== null || $line === null || ! BigDecimal::of($line->amount)->isEqualTo($row->amount)) {
            throw ValidationException::withMessages(['match' => 'Pick an unmatched book entry with the same amount.']);
        }

        $row->update(['journal_line_id' => $journalLineId]);
    }
}
