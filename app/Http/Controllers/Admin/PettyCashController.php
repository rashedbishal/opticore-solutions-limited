<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PettyCashEntry;
use Brick\Math\BigDecimal;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Accounts: the petty cash box. Gated by the `expenses` permission key.
 */
class PettyCashController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Expenses/PettyCash', [
            'balance' => PettyCashEntry::balance(),
            'entries' => PettyCashEntry::query()->orderByDesc('entry_on')->orderByDesc('id')->limit(200)->get()->map(fn (PettyCashEntry $e): array => [
                'id' => $e->id,
                'kind' => $e->kind,
                'amount' => $e->amount,
                'date' => $e->entry_on->toDateString(),
                'description' => $e->description,
                'by' => $e->recorded_by_name,
            ])->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'kind' => ['required', 'in:topup,spend'],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:100000000', 'decimal:0,2'],
            'entry_on' => ['required', 'date', 'before_or_equal:'.now('Asia/Dhaka')->toDateString()],
            'description' => ['required', 'string', 'max:255'],
        ]);

        DB::transaction(function () use ($validated, $request): void {
            // One writer at a time, so two people cannot both spend the last of the box.
            DB::select('select pg_advisory_xact_lock(hashtext(?))', ['petty_cash']);

            $balance = PettyCashEntry::balance();

            if ($validated['kind'] === 'spend' && BigDecimal::of((string) $validated['amount'])->isGreaterThan($balance)) {
                throw ValidationException::withMessages(['amount' => "The box only has {$balance} BDT."]);
            }

            PettyCashEntry::create($validated + ['recorded_by_name' => $request->user('admin')->name]);
        });

        return back()->with('success', 'Recorded.');
    }
}
