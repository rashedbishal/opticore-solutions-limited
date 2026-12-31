<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DocumentTemplate;
use App\Models\Employee;
use App\Models\EmployeeDocument;
use App\Models\ProfileChangeRequest;
use App\Support\Attendance\AttendanceClock;
use App\Support\Audit\SensitiveView;
use App\Support\Payroll\Payroll;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Spatie\LaravelPdf\Facades\Pdf;
use Throwable;

/**
 * HR: letter templates and employees' requests to change protected details.
 * Gated by the `employees` permission key.
 */
class HrPaperworkController extends Controller
{
    private const LABELS = ['full_name' => 'Name', 'nid' => 'National ID', 'bank_name' => 'Bank', 'bank_account_number' => 'Account number', 'qualifications' => 'Qualifications and experience', 'software_skills' => 'Software proficiency', 'portfolio_links' => 'Portfolio links'];

    private const PAYROLL_ONLY = ['nid', 'bank_name', 'bank_account_number'];

    public function index(Request $request): Response
    {
        $pending = ProfileChangeRequest::query()->with('employee')->where('status', 'pending')->oldest()->get();
        $mayReadPayrollFields = $request->user('admin')->canAccess('payroll');

        // The screen shows the new NID and bank numbers to Payroll, so that viewing is written down (once per person).
        if ($mayReadPayrollFields) {
            $pending->pluck('employee')->filter()->unique('id')->each(fn (Employee $e) => SensitiveView::record($e));
        }

        return Inertia::render('Admin/Employee/Paperwork', [
            'templates' => DocumentTemplate::query()->orderBy('title')->get(['id', 'title', 'body']),
            'placeholders' => DocumentTemplate::PLACEHOLDERS,
            'employees' => Employee::query()->where('status', 'active')->orderBy('full_name')->get()->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name])->all(),
            'changes' => $pending->filter(fn (ProfileChangeRequest $r): bool => $r->employee !== null)->map(fn (ProfileChangeRequest $r): array => [
                'id' => $r->id,
                'employee' => $r->employee->full_name,
                'changes' => collect($r->changes)->map(fn (string $value, string $key): string => (self::LABELS[$key] ?? $key).': '.(in_array($key, self::PAYROLL_ONLY, true) && ! $mayReadPayrollFields ? 'needs Payroll access' : $value))->values()->all(),
            ])->all(),
        ]);
    }

    public function storeTemplate(Request $request): RedirectResponse
    {
        DocumentTemplate::create($request->validate(['title' => ['required', 'string', 'max:160'], 'body' => ['required', 'string', 'max:20000']]));

        return back()->with('success', 'Template saved.');
    }

    public function destroyTemplate(DocumentTemplate $template): RedirectResponse
    {
        $template->delete();

        return back();
    }

    /**
     * Fill a template for one person and file the PDF in their documents.
     */
    public function generate(Request $request, DocumentTemplate $template, Payroll $payroll): RedirectResponse
    {
        $validated = $request->validate(['employee_id' => ['required', 'integer', 'exists:admin.employees,id']]);
        $employee = Employee::query()->with(['department', 'designation', 'employmentType'])->findOrFail($validated['employee_id']);

        $values = [
            'name' => $employee->full_name,
            'employee_id' => $employee->employee_code,
            'designation' => data_get($employee, 'designation.name') ?? '—',
            'department' => data_get($employee, 'department.name') ?? '—',
            'employment_type' => data_get($employee, 'employmentType.name') ?? '—',
            'joined_on' => $employee->joined_on->format('d F Y'),
            'today' => now('Asia/Dhaka')->format('d F Y'),
        ];

        // A salary only goes into a letter when the person writing it may see salaries.
        $showsSalary = preg_match('/\{\{\s*salary\s*\}\}/', $template->body) === 1;

        if ($showsSalary) {
            abort_unless($request->user('admin')->canAccess('payroll'), 403);
            $values['salary'] = ($payroll->salaryOn($employee, CarbonImmutable::parse(app(AttendanceClock::class)->today()))->gross ?? '—').' BDT';
        }

        $body = preg_replace_callback('/\{\{\s*(\w+)\s*\}\}/', fn (array $m): string => $values[$m[1]] ?? $m[0], $template->body);

        $version = (int) EmployeeDocument::query()->where('employee_id', $employee->id)->where('document_template_id', $template->id)->max('version') + 1;
        $path = "employee-documents/{$employee->id}/".Str::uuid().'.pdf';
        Storage::disk('local')->makeDirectory(dirname($path));
        try {
            Pdf::view('pdf.letter', ['title' => $template->title, 'body' => $body])->format('a4')->save(Storage::disk('local')->path($path));
        } catch (Throwable $e) {
            report($e);

            return back()->with('error', 'The PDF could not be made, so no letter was saved. Please tell your system administrator.');
        }

        EmployeeDocument::create([
            'employee_id' => $employee->id,
            'title' => $template->title.($version > 1 ? " (v{$version})" : ''),
            'document_template_id' => $template->id,
            'version' => $version,
            'shows_salary' => $showsSalary,
            'file_path' => $path,
            'original_name' => Str::slug($template->title).($version > 1 ? "-v{$version}" : '').'.pdf',
            'size' => Storage::disk('local')->exists($path) ? Storage::disk('local')->size($path) : 0,
            'uploaded_by_name' => $request->user('admin')->name,
        ]);

        return back()->with('success', "Letter made and added to {$employee->full_name}'s documents".($version > 1 ? " as version {$version}; the earlier version stays." : '.'));
    }

    public function decideChange(Request $request, ProfileChangeRequest $change): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean']]);
        abort_unless($change->status === 'pending', 422);

        // Nobody approves a change to their own record.
        abort_if($change->employee->admin_id === $request->user('admin')->getKey() && ! $request->user('admin')->isMotherAdmin(), 403);

        // Someone who has already left cannot have their record changed any more.
        abort_if($validated['approve'] && $change->employee->status === 'former', 422, 'This person has left, so the change cannot be applied.');

        // Nobody decides a change they cannot see the new value of.
        abort_if(array_intersect_key($change->changes, array_flip(self::PAYROLL_ONLY)) !== [] && ! $request->user('admin')->canAccess('payroll'), 403, 'This change touches National ID or bank details, so it needs Payroll access.');

        DB::connection('admin')->transaction(function () use ($change, $validated, $request): void {
            // Two people deciding at the same moment: the second waits here and then finds it decided.
            abort_unless(ProfileChangeRequest::query()->lockForUpdate()->findOrFail($change->id)->status === 'pending', 422);

            if ($validated['approve']) {
                $values = array_intersect_key($change->changes, self::LABELS);
                $change->employee->update($values);

                // The login carries the name too (the normal edit keeps the two the same).
                if (isset($values['full_name'])) {
                    $change->employee->account()->update(['name' => $values['full_name']]);
                }
            }

            $change->update(['status' => $validated['approve'] ? 'approved' : 'rejected', 'decided_by_name' => $request->user('admin')->name, 'decided_at' => now()]);
        });

        return back()->with('success', 'Done.');
    }
}
