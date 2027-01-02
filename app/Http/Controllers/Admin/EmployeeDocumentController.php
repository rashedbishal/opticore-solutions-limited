<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Employee;
use App\Models\EmployeeDocument;
use App\Models\Policy;
use App\Rules\GenuineUpload;
use App\Support\Orders\OrderNotifications;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * HR: documents kept for each employee, and the policies to acknowledge.
 * Gated by the `employees` permission key.
 */
class EmployeeDocumentController extends Controller
{
    public function index(): Response
    {
        $employees = Employee::query()->where('status', 'active')->orderBy('full_name')->get();
        // Names for the document list include people working out their notice (and, with trashed, the ones who left).
        $page = EmployeeDocument::query()->latest()->latest('id')->paginate(25)->withQueryString();
        $documents = $page->getCollection();
        $names = Employee::query()->withTrashed()->whereIn('id', $documents->pluck('employee_id')->unique())->pluck('full_name', 'id');
        // Only a count per policy, and the people who did acknowledge: no more row-by-row loading of every acknowledgement.
        $ackedBy = DB::connection('admin')->table('policy_acknowledgements')->select('policy_id', 'employee_id')->get()->groupBy('policy_id')->map(fn ($rows) => $rows->pluck('employee_id')->flip());

        $admin = request()->user('admin');
        $ownId = Employee::query()->where('admin_id', $admin->getKey())->value('id');

        return Inertia::render('Admin/Employee/Documents', [
            'employees' => $employees->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name])->all(),
            'documents' => $documents->map(fn (EmployeeDocument $d): array => [
                'id' => $d->id,
                'employee' => $names[$d->employee_id] ?? 'Former employee',
                'title' => $d->title,
                'file' => $d->original_name,
                'can_open' => $this->mayOpen($admin, $d, $ownId),
                'can_remove' => $this->mayRemove($admin, $d),
            ])->all(),
            'paging' => ['total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(), 'links' => $page->linkCollection()->all()],
            'policies' => Policy::query()->latest()->get()->map(fn (Policy $p): array => [
                'id' => $p->id,
                'title' => $p->title,
                'body' => $p->body,
                'is_active' => $p->is_active,
                'acknowledged' => $ackedBy->get($p->id)?->count() ?? 0,
                'missing' => $p->is_active ? $employees->reject(fn (Employee $e): bool => $ackedBy->get($p->id)?->has($e->id) ?? false)->pluck('full_name')->values()->all() : [],
            ])->all(),
        ]);
    }

    public function store(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate(['title' => ['required', 'string', 'max:160'], 'file' => ['required', 'file', 'extensions:'.implode(',', config('uploads.hr_document.extensions')), new GenuineUpload, 'max:'.config('uploads.hr_document.max_kb')]]);
        $file = $request->file('file');

        EmployeeDocument::create([
            'employee_id' => $employee->id,
            'title' => $validated['title'],
            'file_path' => $file->store("employee-documents/{$employee->id}", 'local'),
            'original_name' => $file->getClientOriginalName(),
            'size' => $file->getSize(),
            'uploaded_by_name' => $request->user('admin')->name,
        ]);

        return back()->with('success', 'Document saved. The employee can see it in their portal.');
    }

    public function download(Request $request, EmployeeDocument $document): StreamedResponse
    {
        abort_unless($this->mayOpen($request->user('admin'), $document), 403, 'This letter shows a salary, so it needs Payroll access.');
        abort_unless(Storage::disk('local')->exists($document->file_path), 404);

        return Storage::disk('local')->download($document->file_path, $document->original_name);
    }

    /** A letter that prints a salary is for Payroll, and for the person it is about. */
    private function mayOpen(Admin $admin, EmployeeDocument $document, ?int $ownId = null): bool
    {
        return ! $document->getAttribute('shows_salary')
            || $admin->canAccess('payroll')
            || $document->employee_id === ($ownId ?? Employee::query()->where('admin_id', $admin->getKey())->value('id'));
    }

    /** Taking a salary letter away is for Payroll, the same people who may read it (not the person it is about). */
    private function mayRemove(Admin $admin, EmployeeDocument $document): bool
    {
        return ! $document->getAttribute('shows_salary') || $admin->canAccess('payroll');
    }

    public function destroy(Request $request, EmployeeDocument $document): RedirectResponse
    {
        abort_unless($this->mayRemove($request->user('admin'), $document), 403, 'This letter shows a salary, so removing it needs Payroll access.');

        Storage::disk('local')->delete($document->file_path);
        $document->delete();

        return back()->with('success', 'Document removed.');
    }

    public function storePolicy(Request $request): RedirectResponse
    {
        Policy::create($request->validate(['title' => ['required', 'string', 'max:160'], 'body' => ['required', 'string', 'max:20000']]) + ['published_by_name' => $request->user('admin')->name]);

        return back()->with('success', 'Policy published. Every employee must acknowledge it.');
    }

    public function togglePolicy(Policy $policy): RedirectResponse
    {
        $policy->update(['is_active' => ! $policy->is_active]);

        return back();
    }

    /**
     * Edit a policy. When the admin ticks "acknowledge again", every acknowledgement is cleared, so each employee
     * sees it as waiting on their home page after sign-in, and the ones who had agreed are told in Alerts and by email.
     */
    public function updatePolicy(Request $request, Policy $policy, OrderNotifications $notifications): RedirectResponse
    {
        $validated = $request->validate(['title' => ['required', 'string', 'max:160'], 'body' => ['required', 'string', 'max:20000'], 'acknowledge_again' => ['nullable', 'boolean']]);
        $again = (bool) ($validated['acknowledge_again'] ?? false);
        $policy->update(['title' => $validated['title'], 'body' => $validated['body']]);

        if ($again) {
            $who = DB::connection('admin')->table('policy_acknowledgements')->where('policy_id', $policy->id)->pluck('employee_id');
            DB::connection('admin')->table('policy_acknowledgements')->where('policy_id', $policy->id)->delete();

            if ($policy->is_active) {
                Employee::query()->whereIn('id', $who)->where('status', 'active')->with('account')->get()->each(function (Employee $e) use ($notifications, $policy): void {
                    if ($e->account !== null) {
                        rescue(fn () => $notifications->toStaff($e->account, "Policy changed: {$policy->title}", 'A policy was changed', ['Please read the new version and acknowledge it again.'], 'Open', url('/staff/documents')));
                    }
                });
            }
        }

        return back()->with('success', $again ? 'Policy saved. Employees must acknowledge it again.' : 'Policy saved.');
    }

    public function destroyPolicy(Policy $policy): RedirectResponse
    {
        // (its acknowledgements go with it: the table cascades)
        $policy->delete();

        return back()->with('success', 'Policy deleted.');
    }
}
