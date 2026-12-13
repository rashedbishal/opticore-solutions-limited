<?php

use App\Models\Admin;
use App\Models\JournalEntry;
use App\Models\LedgerAccount;
use App\Support\Finance\BooksLock;
use App\Support\Finance\Ledger;
use App\Support\Finance\Statements;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->ledger = app(Ledger::class);
    $this->cash = LedgerAccount::query()->where('type', 'asset')->orderBy('code')->firstOrFail();
    $this->income = LedgerAccount::query()->where('system_key', 'income')->firstOrFail();
    $this->expense = LedgerAccount::query()->where('system_key', 'petty_spend')->firstOrFail();
    $this->boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);
});

function sale($test, string $amount = '1000', string $date = '2026-03-10', ?string $key = null): ?JournalEntry
{
    return $test->ledger->post($date, 'Sale', [
        ['account' => $test->cash->id, 'debit' => $amount],
        ['account' => 'income', 'credit' => $amount],
    ], $key, 'Test');
}

describe('posting entries', function () {
    it('keeps a balanced entry with its lines and a number', function () {
        $entry = sale($this);

        expect($entry->reference)->toStartWith('JV')->and($entry->lines)->toHaveCount(2);
    });

    it('refuses an entry whose debits and credits differ', function () {
        $this->ledger->post('2026-03-10', 'Off', [['account' => $this->cash->id, 'debit' => '100'], ['account' => 'income', 'credit' => '90']]);
    })->throws(ValidationException::class);

    it('refuses a line that is both debit and credit, or negative, or an entry with one line', function () {
        expect(fn () => $this->ledger->post('2026-03-10', 'x', [['account' => $this->cash->id, 'debit' => '5', 'credit' => '5'], ['account' => 'income', 'credit' => '0']]))->toThrow(ValidationException::class)
            ->and(fn () => $this->ledger->post('2026-03-10', 'x', [['account' => $this->cash->id, 'debit' => '-5'], ['account' => 'income', 'credit' => '-5']]))->toThrow(ValidationException::class)
            ->and(fn () => $this->ledger->post('2026-03-10', 'x', [['account' => $this->cash->id, 'debit' => '5']]))->toThrow(ValidationException::class);
    });

    it('posts an event only once for the same source key', function () {
        expect(sale($this, '100', '2026-03-10', 'invoice:1'))->not->toBeNull()->and(sale($this, '100', '2026-03-10', 'invoice:1'))->toBeNull()
            ->and(JournalEntry::query()->count())->toBe(1);
    });
});

describe('reversing', function () {
    it('posts the mirror image once and never twice', function () {
        $entry = sale($this);

        $reversal = $this->ledger->reverse($entry, 'Boss');

        expect($reversal->reverses_id)->toBe($entry->id)
            ->and($reversal->lines->firstWhere('ledger_account_id', $this->cash->id)->credit)->toBe('1000.00')
            ->and(fn () => $this->ledger->reverse($entry->refresh(), 'Boss'))->toThrow(ValidationException::class)
            ->and(fn () => $this->ledger->reverse($reversal, 'Boss'))->toThrow(ValidationException::class);
    });
});

describe('closed books', function () {
    beforeEach(fn () => app(BooksLock::class)->close(CarbonImmutable::parse('2026-01-31'), $this->boss));

    it('refuses a typed entry dated in a closed period', function () {
        sale($this, '100', '2026-01-15');
    })->throws(ValidationException::class);

    it('moves an automatic entry for an old event to the first open day and says so', function () {
        $entry = sale($this, '100', '2026-01-15', 'invoice:old');

        expect($entry->entry_on->toDateString())->toBe('2026-02-01')->and($entry->description)->toContain('books closed');
    });

    it('takes entries after the closing date as usual', function () {
        expect(sale($this, '100', '2026-02-10')->entry_on->toDateString())->toBe('2026-02-10');
    });

    it('can be closed only further forward, only after the year ended, and only by a Super Admin', function () {
        $lock = app(BooksLock::class);
        $plain = Admin::factory()->withPermissions(['accounting'])->create();

        expect(fn () => $lock->close(CarbonImmutable::parse('2026-01-15'), $this->boss))->toThrow(ValidationException::class)
            ->and(fn () => $lock->close(CarbonImmutable::now()->addDay(), $this->boss))->toThrow(ValidationException::class)
            ->and(fn () => $lock->close(CarbonImmutable::parse('2026-02-28'), $plain))->toThrow(ValidationException::class);
    });

    it('is reopened only by the mother admin, with a reason on record', function () {
        $lock = app(BooksLock::class);
        $fullAccess = Admin::factory()->fullAccess()->create();

        expect(fn () => $lock->reopen('typo', $fullAccess))->toThrow(ValidationException::class);

        $lock->reopen('typo found', $this->boss);

        expect(BooksLock::lockedThrough())->toBeNull()->and($lock->history()[0]['reason'])->toBe('typo found');
    });
});

describe('the statements', function () {
    it('shows profit as income less expenses for the period', function () {
        sale($this, '1000', '2026-03-10');
        $this->ledger->post('2026-03-12', 'Taxi', [['account' => 'petty_spend', 'debit' => '300'], ['account' => $this->cash->id, 'credit' => '300']], null, 'Test');

        $report = app(Statements::class)->report('2026-01-01', '2026-12-31');

        expect($report['profit_and_loss']['total_income'])->toBe('1000.00')
            ->and($report['profit_and_loss']['total_expenses'])->toBe('300.00')
            ->and($report['profit_and_loss']['profit'])->toBe('700.00');
    });

    it('balances: assets equal liabilities, equity and earnings', function () {
        sale($this, '1000', '2026-03-10');
        $this->ledger->post('2026-03-12', 'Taxi', [['account' => 'petty_spend', 'debit' => '300'], ['account' => $this->cash->id, 'credit' => '300']], null, 'Test');

        $sheet = app(Statements::class)->report('2026-01-01', '2026-12-31')['balance_sheet'];

        expect($sheet['total_assets'])->toBe($sheet['total_liabilities_and_equity'])->and($sheet['total_assets'])->toBe('700.00');
    });

    it('keeps the trial balance equal on both sides', function () {
        sale($this, '1000', '2026-03-10');

        $rows = app(Statements::class)->report('2026-01-01', '2026-12-31')['trial_balance'];

        expect(array_sum(array_map('floatval', array_column($rows, 'debit'))))->toBe(array_sum(array_map('floatval', array_column($rows, 'credit'))));
    });

    it('leaves out income from before the period in the profit but keeps it on the balance sheet', function () {
        sale($this, '500', '2025-06-01');

        $report = app(Statements::class)->report('2026-01-01', '2026-12-31');

        expect($report['profit_and_loss']['profit'])->toBe('0.00')->and($report['balance_sheet']['total_assets'])->toBe('500.00');
    });

    it('is closed to staff without accounting access', function () {
        $other = Admin::factory()->withPermissions(['blogs'])->create();

        $this->actingAs($other, 'admin')->get(route('admin.accounting.index'))->assertForbidden();
    });

    it('opens for accounting staff', function () {
        $accounts = Admin::factory()->withPermissions(['accounting'])->create();

        expect($this->actingAs($accounts, 'admin')->get(route('admin.accounting.index'))->status())->toBeIn([200, 302]);
    });
});
