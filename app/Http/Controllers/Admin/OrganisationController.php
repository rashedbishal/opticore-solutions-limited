<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Designation;
use App\Models\DocumentTemplate;
use App\Models\Employee;
use App\Models\EmploymentType;
use App\Models\OffboardingTemplate;
use App\Support\Staff\OrgStructure;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Company set-up for HR: departments (each with one Team Leader), job titles
 * and employment types. Access is by the `employees` permission key.
 */
class OrganisationController extends Controller
{
    public function __construct(private readonly OrgStructure $org) {}

    public function index(): Response
    {
        return Inertia::render('Admin/Organisation/Index', [
            'departments' => Department::query()->with('teamLeader:id,full_name')->withCount('employees')->orderBy('name')->get()
                ->map(fn (Department $d): array => [
                    'id' => $d->id,
                    'name' => $d->name,
                    'is_active' => $d->is_active,
                    'employees' => $d->employees_count,
                    'team_leader_id' => $d->team_leader_employee_id,
                    'team_leader' => $d->teamLeader?->full_name,
                    'candidates' => Employee::query()->where('department_id', $d->id)->where('status', 'active')->orderBy('full_name')->get(['id', 'full_name'])
                        ->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name])->all(),
                ]),
            'designations' => Designation::query()->withCount('employees')->orderBy('name')->get(['id', 'name']),
            'employmentTypes' => EmploymentType::query()->withCount('employees')->orderBy('name')->get(['id', 'name', 'notice_period_days', 'festival_bonus_percent', 'festival_bonus_after_months', 'joining_template_id', 'records_extra_hours']),
            'letterTemplates' => DocumentTemplate::query()->orderBy('title')->get(['id', 'title as name']),
            'checklist' => OffboardingTemplate::query()->orderBy('sort_order')->orderBy('id')->get(['id', 'title', 'is_active']),
        ]);
    }

    public function storeDepartment(Request $request): RedirectResponse
    {
        Department::create($request->validate(['name' => ['required', 'string', 'max:255', Rule::unique('admin.departments', 'name')->whereNull('deleted_at')]]));

        return back()->with('success', 'Department added. Add its first employee, then choose its Team Leader.');
    }

    public function updateDepartment(Request $request, Department $department): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('admin.departments', 'name')->ignore($department->id)->whereNull('deleted_at')],
            'is_active' => ['required', 'boolean'],
            'team_leader_employee_id' => ['nullable', 'integer', Rule::exists('admin.employees', 'id')->whereNull('deleted_at')],
        ]);

        $department->update(['name' => $validated['name'], 'is_active' => $validated['is_active']]);

        $leaderId = $validated['team_leader_employee_id'] ?? null;

        if ($leaderId !== null && $leaderId !== $department->team_leader_employee_id) {
            $this->org->assignTeamLeader($department, Employee::findOrFail($leaderId));
        }

        return back()->with('success', 'Department saved.');
    }

    public function destroyDepartment(Department $department): RedirectResponse
    {
        return $this->deleteUnused($department, $department->employees()->exists(), 'This department still has employees. Move them first.');
    }

    public function storeDesignation(Request $request): RedirectResponse
    {
        Designation::create($request->validate(['name' => ['required', 'string', 'max:255', Rule::unique('admin.designations', 'name')->whereNull('deleted_at')]]));

        return back()->with('success', 'Job title added.');
    }

    public function updateDesignation(Request $request, Designation $designation): RedirectResponse
    {
        $designation->update($request->validate(['name' => ['required', 'string', 'max:255', Rule::unique('admin.designations', 'name')->ignore($designation->id)->whereNull('deleted_at')]]));

        return back()->with('success', 'Job title saved.');
    }

    public function destroyDesignation(Designation $designation): RedirectResponse
    {
        return $this->deleteUnused($designation, Employee::where('designation_id', $designation->id)->exists(), 'Employees still have this job title.');
    }

    public function storeEmploymentType(Request $request): RedirectResponse
    {
        EmploymentType::create($request->validate(['name' => ['required', 'string', 'max:255', Rule::unique('admin.employment_types', 'name')->whereNull('deleted_at')]]));

        return back()->with('success', 'Employment type added.');
    }

    public function updateEmploymentType(Request $request, EmploymentType $employmentType): RedirectResponse
    {
        $employmentType->update($request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('admin.employment_types', 'name')->ignore($employmentType->id)->whereNull('deleted_at')],
            'notice_period_days' => ['sometimes', 'integer', 'min:0', 'max:365'],
            'festival_bonus_percent' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'festival_bonus_after_months' => ['sometimes', 'integer', 'min:0', 'max:120'],
            'joining_template_id' => ['sometimes', 'nullable', 'integer', 'exists:admin.document_templates,id'],
            'records_extra_hours' => ['sometimes', 'boolean'],
        ]));

        return back()->with('success', 'Employment type saved.');
    }

    public function destroyEmploymentType(EmploymentType $employmentType): RedirectResponse
    {
        return $this->deleteUnused($employmentType, Employee::where('employment_type_id', $employmentType->id)->exists(), 'Employees still use this employment type.');
    }

    public function storeTemplate(Request $request): RedirectResponse
    {
        $validated = $request->validate(['title' => ['required', 'string', 'max:255']]);

        OffboardingTemplate::create($validated + ['sort_order' => (int) OffboardingTemplate::max('sort_order') + 1]);

        return back()->with('success', 'Checklist step added. It applies to people who start leaving from now on.');
    }

    public function updateTemplate(Request $request, OffboardingTemplate $template): RedirectResponse
    {
        $template->update($request->validate(['title' => ['required', 'string', 'max:255'], 'is_active' => ['sometimes', 'boolean']]));

        return back()->with('success', 'Checklist step saved.');
    }

    public function destroyTemplate(OffboardingTemplate $template): RedirectResponse
    {
        $template->delete();

        return back()->with('success', 'Checklist step removed.');
    }

    private function deleteUnused(Model $model, bool $inUse, string $message): RedirectResponse
    {
        if ($inUse) {
            return back()->withErrors(['delete' => $message]);
        }

        $model->delete();

        return back()->with('success', 'Deleted.');
    }
}
