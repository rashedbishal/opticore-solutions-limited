<?php

namespace App\Support\Finance;

use App\Models\JournalEntry;
use App\Models\LedgerAccount;
use App\Support\DocumentNumbers;
use Brick\Math\BigDecimal;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Writes balanced journal entries. Nothing here edits or deletes an entry.
 */
class Ledger
{
    /**
     * @param  array<int, array{account: int|string, debit?: mixed, credit?: mixed, memo?: string|null}>  $lines
     *                                                                                                             `account` is an account id, or a system key.
     */
    public function post(CarbonInterface|string $date, string $description, array $lines, ?string $sourceKey = null, ?string $by = null, ?int $reverses = null): ?JournalEntry
    {
        if ($sourceKey !== null && JournalEntry::query()->where('source_key', $sourceKey)->exists()) {
            return null;
        }

        $system = LedgerAccount::query()->whereNotNull('system_key')->pluck('id', 'system_key');
        $rows = [];
        $debits = BigDecimal::zero();
        $credits = BigDecimal::zero();

        foreach ($lines as $line) {
            $debit = BigDecimal::of((string) ($line['debit'] ?? '0'))->toScale(2);
            $credit = BigDecimal::of((string) ($line['credit'] ?? '0'))->toScale(2);

            if ($debit->isZero() && $credit->isZero()) {
                continue;
            }

            if ($debit->isNegative() || $credit->isNegative() || (! $debit->isZero() && ! $credit->isZero())) {
                throw ValidationException::withMessages(['lines' => 'Each line is either a debit or a credit, above zero.']);
            }

            $rows[] = [
                'ledger_account_id' => is_int($line['account']) ? $line['account'] : $system[$line['account']],
                'debit' => (string) $debit,
                'credit' => (string) $credit,
                'memo' => $line['memo'] ?? null,
            ];
            $debits = $debits->plus($debit);
            $credits = $credits->plus($credit);
        }

        // Closed years take nothing new. An automatic entry for an old event goes into the first open day instead.
        $locked = BooksLock::lockedThrough();
        $entryDate = CarbonImmutable::parse($date instanceof CarbonInterface ? $date->toDateString() : $date);

        if ($locked !== null && $entryDate->lte($locked)) {
            if ($sourceKey === null) {
                throw ValidationException::withMessages(['entry_on' => "The books are closed through {$locked->toDateString()}. Use a later date."]);
            }

            $description .= " (dated {$entryDate->toDateString()}, books closed)";
            $date = $locked->addDay();
        }

        if (count($rows) < 2 || ! $debits->isEqualTo($credits)) {
            throw ValidationException::withMessages(['lines' => "Debits ({$debits}) and credits ({$credits}) must be equal."]);
        }

        return DB::transaction(function () use ($date, $description, $rows, $sourceKey, $by, $reverses): JournalEntry {
            $entry = JournalEntry::create([
                'reference' => DocumentNumbers::nextInSeries('JV'),
                'entry_on' => $date instanceof CarbonInterface ? $date->toDateString() : $date,
                'description' => mb_substr($description, 0, 255),
                'source_key' => $sourceKey,
                'created_by_name' => $by,
                'reverses_id' => $reverses,
            ]);
            $entry->lines()->createMany($rows);

            return $entry;
        });
    }

    /**
     * Undo an entry with its mirror image, dated today.
     */
    public function reverse(JournalEntry $entry, ?string $by): JournalEntry
    {
        if ($entry->reverses_id !== null || JournalEntry::query()->where('reverses_id', $entry->id)->exists()) {
            throw ValidationException::withMessages(['entry' => 'This entry is a reversal or was already reversed.']);
        }

        return $this->post(
            now(),
            "Reversal of {$entry->reference}: {$entry->description}",
            $entry->lines->map(fn ($l): array => ['account' => (int) $l->ledger_account_id, 'debit' => $l->credit, 'credit' => $l->debit])->all(),
            null,
            $by,
            $entry->id,
        );
    }
}
