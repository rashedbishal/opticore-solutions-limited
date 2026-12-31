<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\Vendor;
use App\Models\VendorBill;
use App\Models\VendorPayment;
use Brick\Math\BigDecimal;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Accounts: vendors, their bills and the payments made on them.
 * Gated by the `expenses` permission key (the accounts team).
 */
class VendorController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Expenses/Vendors', [
            'projects' => Project::withoutGlobalScopes()->orderByDesc('reference')->limit(200)->get()->map(fn (Project $p): array => ['id' => $p->id, 'name' => "{$p->reference} {$p->name}"])->all(),
            'vendors' => Vendor::query()->orderBy('name')->get(['id', 'name', 'contact', 'is_active']),
            'bills' => VendorBill::query()->with('vendor')->where('status', '!=', 'void')->orderByRaw("case status when 'paid' then 1 else 0 end")->orderBy('due_on')->limit(100)->get()->map(fn (VendorBill $b): array => [
                'id' => $b->id,
                'vendor' => data_get($b, 'vendor.name') ?? '—',
                'bill_number' => $b->bill_number,
                'description' => $b->description,
                'amount' => $b->amount,
                'outstanding' => $b->outstanding(),
                'due_on' => $b->due_on?->toDateString(),
                'overdue' => $b->status !== 'paid' && $b->due_on !== null && $b->due_on->toDateString() < now()->toDateString(),
                'status' => $b->status,
                'has_file' => $b->file_path !== null,
            ])->all(),
        ]);
    }

    public function storeVendor(Request $request): RedirectResponse
    {
        Vendor::create($request->validate(['name' => ['required', 'string', 'max:160'], 'contact' => ['nullable', 'string', 'max:255']]));

        return back()->with('success', 'Vendor added.');
    }

    public function storeBill(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'vendor_id' => ['required', 'integer', 'exists:vendors,id'],
            'project_id' => ['nullable', 'string', 'exists:projects,id'],
            'bill_number' => ['nullable', 'string', 'max:80'],
            'description' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:1', 'max:1000000000'],
            'issued_on' => ['required', 'date'],
            'due_on' => ['nullable', 'date', 'after_or_equal:issued_on'],
            'file' => ['nullable', 'file', 'max:10240', 'mimes:jpg,jpeg,png,pdf'],
        ]);
        $file = $request->file('file');

        VendorBill::create(collect($validated)->except('file')->all() + ['file_path' => $file?->store('vendor-bills', 'local'), 'status' => 'unpaid', 'paid' => 0]);

        return back()->with('success', 'Bill recorded.');
    }

    public function pay(Request $request, VendorBill $bill): RedirectResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'paid_on' => ['required', 'date'],
            'method' => ['required', 'in:cash,bank_transfer,other'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        DB::transaction(function () use ($bill, $validated, $request): void {
            $locked = VendorBill::query()->lockForUpdate()->findOrFail($bill->id);
            $amount = BigDecimal::of((string) $validated['amount']);

            if ($locked->status === 'void' || $amount->isGreaterThan($locked->outstanding())) {
                throw ValidationException::withMessages(['amount' => "That is more than the {$locked->outstanding()} still owed on this bill."]);
            }

            VendorPayment::create(['vendor_bill_id' => $locked->id, 'amount' => (string) $amount, 'paid_on' => $validated['paid_on'], 'method' => $validated['method'], 'note' => $validated['note'] ?? null, 'recorded_by_name' => $request->user('admin')->name]);

            $paid = BigDecimal::of($locked->paid)->plus($amount);
            $locked->update(['paid' => (string) $paid->toScale(2), 'status' => $paid->isGreaterThanOrEqualTo($locked->amount) ? 'paid' : 'partial']);
        });

        return back()->with('success', 'Payment recorded.');
    }

    public function void(VendorBill $bill): RedirectResponse
    {
        if (BigDecimal::of($bill->paid)->isGreaterThan(0)) {
            return back()->with('error', 'A bill with payments cannot be cancelled.');
        }

        $bill->update(['status' => 'void']);

        return back()->with('success', 'Bill cancelled.');
    }

    public function file(VendorBill $bill): StreamedResponse
    {
        abort_unless($bill->file_path !== null && Storage::disk('local')->exists($bill->file_path), 404);

        return Storage::disk('local')->download($bill->file_path);
    }
}
