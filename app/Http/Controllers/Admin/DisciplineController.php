<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DisciplinaryRecord;
use App\Models\Employee;
use App\Support\Orders\OrderNotifications;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Warnings and disciplinary records. Gated by the `employees` permission key.
 */
class DisciplineController extends Controller
{
    private function allow(Request $request): void
    {
        abort_unless($request->user('admin')->canAccess('employees.discipline'), 403, 'You may not handle warnings.');
    }

    public function index(Request $request): Response
    {
        $this->allow($request);

        $page = DisciplinaryRecord::query()->with('employee')->latest('issued_on')->latest('id')->paginate(25)->withQueryString();

        return Inertia::render('Admin/Employee/Discipline', [
            'records' => $page->getCollection()->map(fn (DisciplinaryRecord $r): array => $r->toRow() + ['employee' => $r->employee?->full_name])->all(),
            'paging' => ['total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(), 'links' => $page->linkCollection()->all()],
            'employees' => Employee::query()->where('status', 'active')->orderBy('full_name')->get(['id', 'full_name as name']),
            'kinds' => DisciplinaryRecord::KINDS,
        ]);
    }

    public function store(Request $request, OrderNotifications $notifications): RedirectResponse
    {
        $this->allow($request);
        $validated = $request->validate([
            'employee_id' => ['required', 'integer', 'exists:admin.employees,id'],
            'kind' => ['required', Rule::in(array_keys(DisciplinaryRecord::KINDS))],
            'subject' => ['required', 'string', 'max:200'],
            'details' => ['required', 'string', 'max:5000'],
            'issued_on' => ['required', 'date', 'before_or_equal:'.now('Asia/Dhaka')->toDateString()],
        ]);
        $employee = Employee::query()->findOrFail($validated['employee_id']);

        // Nobody writes up themselves, which would also let them read it first.
        abort_if($employee->admin_id === $request->user('admin')->getKey(), 403);

        DisciplinaryRecord::create($validated + ['issued_by_name' => $request->user('admin')->name]);

        if ($employee->account !== null) {
            // The email carries no detail: it is read inside the portal.
            $notifications->toStaff($employee->account, 'HR added something to your record', 'Please read it', ['Open your documents page to read it.'], 'Open', route('staff.documents'));
        }

        return back()->with('success', 'Recorded. The employee has been told.');
    }

    public function withdraw(Request $request, DisciplinaryRecord $record): RedirectResponse
    {
        $this->allow($request);
        $validated = $request->validate(['reason' => ['required', 'string', 'max:500']]);

        abort_if($record->withdrawn_at !== null, 422, 'This record is already withdrawn.');

        $record->update(['withdrawn_at' => now(), 'withdrawn_reason' => $validated['reason']]);

        return back()->with('success', 'Withdrawn. It stays on file, marked as withdrawn.');
    }
}
