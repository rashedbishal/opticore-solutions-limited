<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Support\Finance\Expenses;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Accounts: every expense, the second approval, and paying people back.
 * Gated by the `expenses` permission key.
 */
class ExpenseController extends Controller
{
    public function __construct(private readonly Expenses $expenses) {}

    public function index(Request $request): Response
    {
        $admin = $request->user('admin');
        $names = ExpenseCategory::query()->pluck('name', 'id');

        return Inertia::render('Admin/Expenses/Index', [
            'categories' => ExpenseCategory::query()->orderBy('name')->get(['id', 'name', 'is_active']),
            'expenses' => Expense::query()->latest()->limit(100)->get()->map(fn (Expense $e): array => [
                'id' => $e->id,
                'reference' => $e->reference,
                'employee' => $e->employee_name,
                'category' => $names[$e->expense_category_id] ?? '',
                'amount' => $e->amount,
                'spent_on' => $e->spent_on->toDateString(),
                'description' => $e->description,
                'status' => $e->status,
                'has_receipt' => $e->receipt_path !== null,
                'duplicate_warning' => $e->duplicate_warning,
                'over_budget_warning' => $e->status === 'pending' ? $this->expenses->overBudgetWarning($e) : null,
                'can_decide' => $this->expenses->mayDecide($e, $admin),
            ])->all(),
        ]);
    }

    public function decide(Request $request, Expense $expense): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'comment' => ['nullable', 'string', 'max:255'], 'above_budget' => ['nullable', 'boolean']]);

        $this->expenses->decide($expense, (bool) $validated['approve'], $validated['comment'] ?? null, $request->user('admin'), (bool) ($validated['above_budget'] ?? false));

        return back()->with('success', 'Done.');
    }

    public function reimburse(Expense $expense): RedirectResponse
    {
        $this->expenses->reimburse($expense);

        return back()->with('success', 'Marked as paid back.');
    }

    public function receipt(Expense $expense): StreamedResponse
    {
        abort_unless($expense->receipt_path !== null && Storage::disk('local')->exists($expense->receipt_path), 404);

        return Storage::disk('local')->download($expense->receipt_path);
    }

    public function storeCategory(Request $request): RedirectResponse
    {
        ExpenseCategory::create($request->validate(['name' => ['required', 'string', 'max:80']]));

        return back()->with('success', 'Category added.');
    }
}
