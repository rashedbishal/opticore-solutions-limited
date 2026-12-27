<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AccountantReview;
use App\Models\LedgerAccount;
use App\Support\Finance\AccountantSignOff;
use App\Support\SpreadsheetSafe;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Where the agency's accountant reviews the books (FIN-03, FIN-04): download the chart of accounts, then record
 * the accountant's decision on each part. Nothing here changes the books themselves.
 */
class AccountantReviewController extends Controller
{
    public function index(AccountantSignOff $signOff): Response
    {
        return Inertia::render('Admin/Accounting/Review', [
            'items' => $signOff->overview(),
            'history' => AccountantReview::query()->latest('id')->limit(40)->get()->map(fn (AccountantReview $r): array => [
                'id' => $r->id,
                'item' => AccountantSignOff::ITEMS[$r->item]['label'] ?? $r->item,
                'status' => $r->status,
                'reviewer_name' => $r->reviewer_name,
                'notes' => $r->notes,
                'reviewed_on' => $r->reviewed_on->toDateString(),
            ]),
            'required' => $signOff->requiredToClose(),
            'cleared' => $signOff->clearedToClose(),
        ]);
    }

    public function store(Request $request, AccountantSignOff $signOff): RedirectResponse
    {
        $data = $request->validate([
            'item' => ['required', Rule::in(array_keys(AccountantSignOff::ITEMS))],
            'status' => ['required', Rule::in(['approved', 'changes_requested'])],
            'reviewer_name' => ['required', 'string', 'max:255'],
            'reviewer_email' => ['nullable', 'email', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000', Rule::requiredIf($request->input('status') === 'changes_requested')],
        ]);

        $signOff->record($data['item'], $data['status'], $data['reviewer_name'], $data['reviewer_email'] ?? null, $data['notes'] ?? null, $request->user('admin'));

        return back()->with('success', 'The accountant\'s decision is recorded.');
    }

    /** The chart of accounts as a spreadsheet the accountant can open. */
    public function chart(): StreamedResponse
    {
        return response()->streamDownload(function (): void {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Code', 'Name', 'Type', 'Active', 'System account']);

            foreach (LedgerAccount::query()->orderBy('code')->get() as $a) {
                fputcsv($out, [SpreadsheetSafe::text($a->code), SpreadsheetSafe::text($a->name), $a->type, $a->is_active ? 'yes' : 'no', $a->system_key ?? '']);
            }

            fclose($out);
        }, 'chart-of-accounts.csv', ['Content-Type' => 'text/csv']);
    }
}
