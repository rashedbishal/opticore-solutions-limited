<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\DisciplinaryRecord;
use App\Models\Employee;
use App\Models\EmployeeDocument;
use App\Models\Policy;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * An employee's own documents and the policies waiting for their acknowledgement.
 */
class DocumentController extends Controller
{
    public function index(Request $request): Response|RedirectResponse
    {
        $employee = $this->employee($request);

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        $done = DB::connection('admin')->table('policy_acknowledgements')->where('employee_id', $employee->id)->pluck('acknowledged_at', 'policy_id');

        $records = DisciplinaryRecord::query()->where('employee_id', $employee->id)->latest('issued_on')->latest('id')->get();
        $rows = $records->map(fn (DisciplinaryRecord $r): array => $r->toRow())->all();
        // Opening the page is reading them.
        $records->whereNull('seen_at')->each->update(['seen_at' => now()]);

        return Inertia::render('Staff/Documents', [
            'records' => $rows,
            'documents' => EmployeeDocument::query()->where('employee_id', $employee->id)->latest()->get()->map(fn (EmployeeDocument $d): array => ['id' => $d->id, 'title' => $d->title, 'file' => $d->original_name, 'added' => $d->created_at->toDateString()])->all(),
            'policies' => Policy::query()->where('is_active', true)->latest()->get()->map(fn (Policy $p): array => ['id' => $p->id, 'title' => $p->title, 'body' => $p->body, 'acknowledged' => $done->has($p->id)])->all(),
        ]);
    }

    public function download(Request $request, EmployeeDocument $document): StreamedResponse
    {
        abort_unless($document->employee_id === $this->employee($request)?->id && Storage::disk('local')->exists($document->file_path), 404);

        return Storage::disk('local')->download($document->file_path, $document->original_name);
    }

    /**
     * The employee's own side of it, once.
     */
    public function respond(Request $request, DisciplinaryRecord $record): RedirectResponse
    {
        abort_unless($record->employee_id === $this->employee($request)?->id, 404);
        $validated = $request->validate(['response' => ['required', 'string', 'max:2000']]);

        if ($record->employee_response === null) {
            $record->update(['employee_response' => $validated['response']]);
        }

        return back()->with('success', 'Your reply is saved.');
    }

    public function acknowledge(Request $request, Policy $policy): RedirectResponse
    {
        abort_unless($policy->is_active, 404);

        $employee = $this->employee($request);
        abort_if($employee === null, 403);

        DB::connection('admin')->table('policy_acknowledgements')->insertOrIgnore([
            'policy_id' => $policy->id,
            'employee_id' => $employee->id,
            'acknowledged_at' => now(),
        ]);

        return back()->with('success', 'Thank you. Your acknowledgement is recorded.');
    }

    private function employee(Request $request): ?Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();
    }
}
