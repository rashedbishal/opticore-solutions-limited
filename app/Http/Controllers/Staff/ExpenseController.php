<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Support\AgencySettings;
use App\Support\Finance\Expenses;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * An employee's expense claims, plus the claims waiting for them to approve.
 */
class ExpenseController extends Controller
{
    public function __construct(private readonly Expenses $expenses) {}

    public function index(Request $request): Response|RedirectResponse
    {
        $employee = $this->employee($request);

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        $admin = $request->user('admin');
        $categories = ExpenseCategory::query()->where('is_active', true)->orderBy('name')->get();
        $names = $categories->pluck('name', 'id');
        $row = fn (Expense $e): array => [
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
        ];

        return Inertia::render('Staff/Expenses', [
            'projects' => $this->expenses->projectsFor($employee)->map(fn ($p): array => ['id' => $p->id, 'name' => "{$p->reference} {$p->name}"])->all(),
            'categories' => $categories->map(fn (ExpenseCategory $c): array => ['id' => $c->id, 'name' => $c->name])->all(),
            'receipt_over' => AgencySettings::int('finance.receipt_required_over'),
            'mine' => Expense::query()->where('employee_id', $employee->id)->latest()->limit(30)->get()->map($row)->all(),
            'to_decide' => Expense::query()->where('status', 'pending')->where('employee_id', '!=', $employee->id)->latest()->get()
                ->filter(fn (Expense $e): bool => $this->expenses->mayDecide($e, $admin))->map($row)->values()->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'expense_category_id' => ['required', 'integer', 'exists:expense_categories,id'],
            'amount' => ['required', 'numeric', 'min:1', 'max:100000000'],
            'spent_on' => ['required', 'date', 'before_or_equal:'.now('Asia/Dhaka')->toDateString()],
            'description' => ['required', 'string', 'max:500'],
            'project_id' => ['nullable', 'string'],
            'receipt' => ['nullable', 'file', 'max:10240', 'mimes:jpg,jpeg,png,pdf'],
        ]);

        $this->expenses->submit($this->employee($request) ?? abort(403), $validated['expense_category_id'], (string) $validated['amount'], $validated['spent_on'], $validated['description'], $request->file('receipt'), $validated['project_id'] ?? null);

        $sent = Expense::query()->where('employee_id', $this->employee($request)->id ?? 0)->latest('id')->first();
        $warning = $sent === null ? null : $this->expenses->overBudgetWarning($sent);

        return back()->with('success', 'Expense sent for approval.'.($warning ? " Note: {$warning}" : ''));
    }

    public function decide(Request $request, Expense $expense): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'comment' => ['nullable', 'string', 'max:255'], 'above_budget' => ['nullable', 'boolean']]);

        $this->expenses->decide($expense, (bool) $validated['approve'], $validated['comment'] ?? null, $request->user('admin'), (bool) ($validated['above_budget'] ?? false));

        return back()->with('success', 'Done.');
    }

    public function receipt(Request $request, Expense $expense): StreamedResponse
    {
        $mine = $expense->employee_id === $this->employee($request)?->id;
        abort_unless(($mine || $this->expenses->mayDecide($expense, $request->user('admin'))) && $expense->receipt_path !== null && Storage::disk('local')->exists($expense->receipt_path), 404);

        return Storage::disk('local')->download($expense->receipt_path);
    }

    private function employee(Request $request): ?Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();
    }
}
