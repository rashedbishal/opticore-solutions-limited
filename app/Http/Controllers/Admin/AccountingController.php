<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\JournalEntry;
use App\Models\JournalLine;
use App\Models\LedgerAccount;
use App\Support\Audit\AuditLogger;
use App\Support\Finance\AccountantSignOff;
use App\Support\Finance\BookKeeping;
use App\Support\Finance\BooksLock;
use App\Support\Finance\Ledger;
use App\Support\Finance\Statements;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The books. Gated by the `accounting` permission key.
 */
class AccountingController extends Controller
{
    public function __construct(private readonly Ledger $ledger) {}

    public function index(Request $request, Statements $statements): Response
    {
        $validated = $request->validate(['from' => ['nullable', 'date'], 'to' => ['nullable', 'date']]);
        $to = CarbonImmutable::parse($validated['to'] ?? now()->toDateString());
        $from = isset($validated['from']) ? CarbonImmutable::parse($validated['from']) : $statements->yearStart($to);

        return Inertia::render('Admin/Accounting/Index', [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'report' => $statements->report($from->toDateString(), $to->toDateString()),
            'lock' => ['through' => BooksLock::lockedThrough()?->toDateString(), 'history' => app(BooksLock::class)->history(), 'year_end' => $statements->yearStart($to)->subDay()->toDateString(), 'is_mother' => $request->user('admin')->isMotherAdmin(), 'signoff_blocks' => app(AccountantSignOff::class)->requiredToClose() && ! app(AccountantSignOff::class)->clearedToClose()],
        ]);
    }

    public function closeYear(Request $request, BooksLock $lock, AccountantSignOff $signOff): RedirectResponse
    {
        $validated = $request->validate(['through' => ['required', 'date'], 'override_reason' => ['nullable', 'string', 'max:500']]);
        $admin = $request->user('admin');

        // FIN-04: when it is switched on, a year is closed only after the accountant has signed off the chart
        // of accounts and the statements. The mother admin can still close it, with a written reason.
        if ($signOff->requiredToClose() && ! $signOff->clearedToClose()) {
            if (! $admin->isMotherAdmin() || blank($validated['override_reason'] ?? null)) {
                return back()->with('error', 'The accountant has not signed off the chart of accounts and the statements yet. '.($admin->isMotherAdmin() ? 'Give a reason to close the year anyway.' : 'Ask the mother admin.'));
            }

            app(AuditLogger::class)->record($admin, 'updated', [], ['closed_without_accountant_signoff' => $validated['through']], $validated['override_reason']);
        }

        $lock->close(CarbonImmutable::parse($validated['through']), $admin);

        return back()->with('success', 'The books are closed through '.$validated['through'].'.');
    }

    public function reopenBooks(Request $request, BooksLock $lock): RedirectResponse
    {
        $lock->reopen($request->validate(['reason' => ['required', 'string', 'max:500']])['reason'], $request->user('admin'));

        return back()->with('success', 'Reopened.');
    }

    public function journal(): Response
    {
        $reversed = JournalEntry::query()->whereNotNull('reverses_id')->pluck('reverses_id')->all();

        return Inertia::render('Admin/Accounting/Journal', [
            'accounts' => LedgerAccount::query()->orderBy('code')->get(['id', 'code', 'name', 'type', 'is_active']),
            'types' => LedgerAccount::TYPES,
            'entries' => JournalEntry::query()->with('lines.account')->orderByDesc('id')->limit(100)->get()->map(fn (JournalEntry $e): array => [
                'id' => $e->id,
                'reference' => $e->reference,
                'date' => $e->entry_on->toDateString(),
                'description' => $e->description,
                'can_reverse' => $e->reverses_id === null && ! in_array($e->id, $reversed, true) && $e->source_key === null,
                'lines' => $e->lines->map(fn (JournalLine $l): array => ['id' => $l->id, 'account' => trim(data_get($l, 'account.code').' '.data_get($l, 'account.name')) ?: '—', 'memo' => $l->memo, 'debit' => $l->debit, 'credit' => $l->credit])->all(),
            ])->all(),
        ]);
    }

    /**
     * Every journal line between two dates, for the accountant.
     */
    public function export(Request $request): StreamedResponse
    {
        $validated = $request->validate(['from' => ['nullable', 'date'], 'to' => ['nullable', 'date']]);
        $from = $validated['from'] ?? now()->startOfYear()->toDateString();
        $to = $validated['to'] ?? now()->toDateString();

        return response()->streamDownload(function () use ($from, $to): void {
            $out = fopen('php://output', 'w');
            // Cells a spreadsheet would read as a formula are made plain text.
            $safe = fn (string $text): string => preg_match('/^[=+@-]/', $text) === 1 ? "'{$text}" : $text;
            fputcsv($out, ['Reference', 'Date', 'Description', 'Account code', 'Account', 'Debit', 'Credit'], escape: '');

            JournalEntry::query()->with('lines.account')->whereBetween('entry_on', [$from, $to])->chunkById(200, function ($entries) use ($out, $safe): void {
                foreach ($entries as $entry) {
                    foreach ($entry->lines as $line) {
                        fputcsv($out, [$entry->reference, $entry->entry_on->toDateString(), $safe($entry->description), data_get($line, 'account.code'), $safe(data_get($line, 'account.name')), $line->debit, $line->credit], escape: '');
                    }
                }
            });

            fclose($out);
        }, "journal-{$from}-to-{$to}.csv", ['Content-Type' => 'text/csv']);
    }

    public function sync(BookKeeping $books): RedirectResponse
    {
        $result = $books->sync();
        $note = $result['skipped_foreign'] > 0 ? " {$result['skipped_foreign']} foreign-currency payment(s) must be entered by hand." : '';

        return back()->with('success', "Posted {$result['posted']} entries.{$note}");
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'entry_on' => ['required', 'date'],
            'description' => ['required', 'string', 'max:255'],
            'lines' => ['required', 'array', 'min:2', 'max:50'],
            'lines.*.account' => ['required', 'integer', Rule::exists('ledger_accounts', 'id')->where('is_active', true)],
            'lines.*.debit' => ['nullable', 'numeric', 'min:0', 'decimal:0,2'],
            'lines.*.credit' => ['nullable', 'numeric', 'min:0', 'decimal:0,2'],
        ]);
        $lines = array_map(fn (array $l): array => ['account' => (int) $l['account'], 'debit' => $l['debit'] ?? '0', 'credit' => $l['credit'] ?? '0'], $validated['lines']);

        $this->ledger->post($validated['entry_on'], $validated['description'], $lines, null, $request->user('admin')->name);

        return back()->with('success', 'Entry posted.');
    }

    public function reverse(Request $request, JournalEntry $entry): RedirectResponse
    {
        // Automatic entries are corrected at their source, not by hand.
        abort_if($entry->source_key !== null, 422);

        $this->ledger->reverse($entry->load('lines'), $request->user('admin')->name);

        return back()->with('success', 'Reversed.');
    }

    public function storeAccount(Request $request): RedirectResponse
    {
        LedgerAccount::create($request->validate([
            'code' => ['required', 'string', 'max:12', 'unique:ledger_accounts,code'],
            'name' => ['required', 'string', 'max:120'],
            'type' => ['required', Rule::in(LedgerAccount::TYPES)],
        ]));

        return back()->with('success', 'Account added.');
    }
}
