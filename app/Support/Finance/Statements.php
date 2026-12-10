<?php

namespace App\Support\Finance;

use App\Models\LedgerAccount;
use App\Support\AgencySettings;
use Brick\Math\BigDecimal;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Profit and loss, balance sheet and trial balance, read from the journal.
 */
class Statements
{
    /**
     * First day of the financial year holding the given date (FIN-05).
     */
    public function yearStart(CarbonImmutable $date): CarbonImmutable
    {
        $month = AgencySettings::int('finance.year_starts_month');
        $start = $date->setDate($date->year, $month, 1)->startOfDay();

        return $start->gt($date) ? $start->subYear() : $start;
    }

    /**
     * Every account's debit minus credit between two dates (from may be open).
     *
     * @return array<int, array{code: string, name: string, type: string, balance: BigDecimal}>
     */
    private function balances(?string $from, string $to): array
    {
        $sums = DB::table('journal_lines')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_lines.journal_entry_id')
            ->when($from, fn ($q) => $q->where('journal_entries.entry_on', '>=', $from))
            ->where('journal_entries.entry_on', '<=', $to)
            ->groupBy('journal_lines.ledger_account_id')
            ->selectRaw('journal_lines.ledger_account_id as id, sum(debit) as debit, sum(credit) as credit')
            ->get()->keyBy('id');

        return LedgerAccount::query()->orderBy('code')->get()->map(fn (LedgerAccount $a): array => [
            'code' => $a->code,
            'name' => $a->name,
            'type' => $a->type,
            'balance' => BigDecimal::of((string) ($sums[$a->id]->debit ?? '0'))->minus((string) ($sums[$a->id]->credit ?? '0'))->toScale(2),
        ])->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function report(string $from, string $to): array
    {
        $row = fn (array $a, bool $flip = false): array => ['code' => $a['code'], 'name' => $a['name'], 'amount' => (string) ($flip ? $a['balance']->negated() : $a['balance'])];
        $nonZero = fn (array $rows): array => array_values(array_filter($rows, fn (array $a): bool => ! $a['balance']->isZero()));
        $sum = fn (array $rows): BigDecimal => array_reduce($rows, fn (BigDecimal $t, array $a): BigDecimal => $t->plus($a['balance']), BigDecimal::zero()->toScale(2));
        $of = fn (array $rows, string $type): array => array_values(array_filter($rows, fn (array $a): bool => $a['type'] === $type));

        $period = $nonZero($this->balances($from, $to));
        $toDate = $nonZero($this->balances(null, $to));

        $income = $sum($of($period, 'income'))->negated();
        $expense = $sum($of($period, 'expense'));
        $earned = $sum($of($toDate, 'income'))->negated()->minus($sum($of($toDate, 'expense')));
        $assets = $sum($of($toDate, 'asset'));
        $liabilities = $sum($of($toDate, 'liability'))->negated();
        $equity = $sum($of($toDate, 'equity'))->negated();

        return [
            'profit_and_loss' => [
                'income' => array_map(fn (array $a) => $row($a, true), $of($period, 'income')),
                'expenses' => array_map($row, $of($period, 'expense')),
                'total_income' => (string) $income,
                'total_expenses' => (string) $expense,
                'profit' => (string) $income->minus($expense),
            ],
            'balance_sheet' => [
                'assets' => array_map($row, $of($toDate, 'asset')),
                'liabilities' => array_map(fn (array $a) => $row($a, true), $of($toDate, 'liability')),
                'equity' => array_map(fn (array $a) => $row($a, true), $of($toDate, 'equity')),
                'earnings' => (string) $earned,
                'total_assets' => (string) $assets,
                'total_liabilities_and_equity' => (string) $liabilities->plus($equity)->plus($earned),
            ],
            'trial_balance' => array_map(fn (array $a): array => [
                'code' => $a['code'],
                'name' => $a['name'],
                'debit' => $a['balance']->isPositive() ? (string) $a['balance'] : '',
                'credit' => $a['balance']->isNegative() ? (string) $a['balance']->negated() : '',
            ], $toDate),
        ];
    }
}
