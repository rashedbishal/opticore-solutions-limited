<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BankStatementLine;
use App\Support\Finance\BankReconciliation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Bank reconciliation. Gated by the `accounting` permission key.
 */
class BankReconciliationController extends Controller
{
    public function __construct(private readonly BankReconciliation $bank) {}

    public function index(): Response
    {
        return Inertia::render('Admin/Accounting/Bank', [
            'unmatched' => BankStatementLine::query()->whereNull('journal_line_id')->orderBy('posted_on')->limit(300)->get()->map(fn (BankStatementLine $l): array => [
                'id' => $l->id,
                'date' => $l->posted_on->toDateString(),
                'description' => $l->description,
                'amount' => $l->amount,
            ])->all(),
            'matched' => BankStatementLine::query()->whereNotNull('journal_line_id')->orderByDesc('posted_on')->limit(100)->get()->map(fn (BankStatementLine $l): array => [
                'id' => $l->id,
                'date' => $l->posted_on->toDateString(),
                'description' => $l->description,
                'amount' => $l->amount,
            ])->all(),
            'books' => $this->bank->openBookLines()->take(300)->values()->all(),
        ]);
    }

    public function import(Request $request): RedirectResponse
    {
        $request->validate(['file' => ['required', 'file', 'max:2048', 'mimes:csv,txt']]);

        $result = $this->bank->import($request->file('file')->getRealPath());
        $matched = $this->bank->autoMatch();

        return back()->with('success', "Added {$result['added']} row(s), {$result['repeated']} already imported. Matched {$matched} automatically.");
    }

    public function auto(): RedirectResponse
    {
        return back()->with('success', "Matched {$this->bank->autoMatch()} row(s).");
    }

    public function match(Request $request, BankStatementLine $line): RedirectResponse
    {
        $validated = $request->validate(['journal_line_id' => ['required', 'integer']]);

        $this->bank->match($line, $validated['journal_line_id']);

        return back();
    }

    public function unmatch(BankStatementLine $line): RedirectResponse
    {
        $line->update(['journal_line_id' => null]);

        return back();
    }
}
