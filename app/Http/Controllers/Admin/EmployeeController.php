<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Department;
use App\Models\Designation;
use App\Models\Employee;
use App\Models\EmploymentType;
use App\Support\AgencySettings;
use App\Support\Audit\AuditLogger;
use App\Support\Audit\SensitiveView;
use App\Support\Staff\OrgStructure;
use App\Support\Staff\ProfileFields;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * HR: hire employees (a Super Admin or the mother admin creates every staff
 * account, Tier 2 HR-05), edit their records and set who they report to.
 * Access is by the `employees` permission key from the route name.
 */
class EmployeeController extends Controller
{
    private const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

    public function __construct(private readonly OrgStructure $org) {}

    public function index(Request $request): Response
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:100'], 'status' => ['nullable', Rule::in(['active', 'offboarding', 'former', 'suspended'])], 'department' => ['nullable', 'integer']]);
        $department = (int) ($filters['department'] ?? 0) ?: null;
        $q = trim((string) ($filters['q'] ?? ''));
        $like = '%'.addcslashes($q, '%_\\').'%';
        $status = $filters['status'] ?? null;
        $leaders = Department::query()->whereNotNull('team_leader_employee_id')->pluck('team_leader_employee_id')->flip();

        // 25 at a time, searched by name, employee ID, e-mail or phone, and filtered by status (suspended = switched off while still working here).
        $page = Employee::query()
            ->with(['department:id,name', 'designation:id,name', 'employmentType:id,name', 'manager:id,full_name', 'account:id,disabled_at'])
            ->when($department, fn ($query) => $query->inDepartments([$department]))
            ->when($q !== '', fn ($query) => $query->where(fn ($w) => $w->where('full_name', 'ilike', $like)->orWhere('employee_code', 'ilike', $like)->orWhere('phone', 'ilike', $like)
                ->orWhereHas('account', fn ($a) => $a->where('email', 'ilike', $like))))
            ->when($status === 'suspended', fn ($query) => $query->where('status', 'active')->whereHas('account', fn ($a) => $a->whereNotNull('disabled_at')))
            ->when($status !== null && $status !== 'suspended', fn ($query) => $query->where('status', $status))
            ->orderBy('full_name')->orderBy('id')
            ->paginate(25)->withQueryString();

        return Inertia::render('Admin/Employee/Index', [
            'can' => ['accounts' => $request->user('admin')->canAccess('employees.accounts'), 'discipline' => $request->user('admin')->canAccess('employees.discipline')],
            'paging' => ['total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(), 'links' => $page->linkCollection()->all()],
            'department' => $department,
            'departments' => Department::query()->orderBy('name')->get(['id', 'name']),
            'filters' => ['q' => $q, 'status' => $status ?? ''],
            'employees' => $page->getCollection()
                ->map(fn (Employee $e): array => [
                    'id' => $e->id,
                    'code' => $e->employee_code,
                    'name' => $e->full_name,
                    'department' => data_get($e, 'department.name') ?? '—',
                    'designation' => data_get($e, 'designation.name') ?? '—',
                    'type' => data_get($e, 'employmentType.name') ?? '—',
                    'manager' => $e->manager?->full_name,
                    'status' => $e->status,
                    'team_leader' => $leaders->has($e->id),
                    'suspended' => $e->status === 'active' && $e->account?->disabled_at !== null,
                ]),
        ]);
    }

    /**
     * Switch accounts off, one or many, with a reason (SA-16). Everything is
     * kept and they can be switched back on.
     */
    public function suspend(Request $request): RedirectResponse
    {
        $this->mayManageAccounts($request);
        $validated = $request->validate(['ids' => ['required', 'array', 'min:1', 'max:100'], 'ids.*' => ['integer'], 'reason' => ['required', 'string', 'max:500']]);
        $me = $request->user('admin');
        $count = 0;

        Employee::query()->whereIn('id', $validated['ids'])->where('status', 'active')->with('account')->get()->each(function (Employee $e) use ($me, $validated, &$count): void {
            $account = $e->account;

            // Never the person doing it, nor the mother admin, and only the mother admin or a Super Admin may switch off a Super Admin.
            if ($account === null || $account->is($me) || $account->isMotherAdmin() || $account->disabled_at !== null) {
                return;
            }

            if ($account->full_access && ! $me->isMotherAdmin() && ! $me->full_access) {
                return;
            }

            $account->forceFill(['disabled_at' => now(), 'suspension_reason' => $validated['reason'], 'remember_token' => null])->save();
            $account->tokens()->delete();
            app(AuditLogger::class)->record($account, 'suspended', [], ['disabled_at' => now()->toDateTimeString()], $validated['reason']);
            $count++;
        });

        return back()->with('success', "{$count} account(s) suspended.");
    }

    public function reinstate(Request $request): RedirectResponse
    {
        $this->mayManageAccounts($request);
        $ids = $request->validate(['ids' => ['required', 'array', 'min:1', 'max:100'], 'ids.*' => ['integer']])['ids'];
        $me = $request->user('admin');

        // Only people still working here: someone who left stays switched off.
        $count = 0;

        Employee::query()->whereIn('id', $ids)->where('status', 'active')->with('account')->get()->each(function (Employee $e) use (&$count, $me): void {
            $account = $e->account;

            if ($account === null || $account->disabled_at === null) {
                return;
            }

            // As with switching off: only the mother admin or a Super Admin may switch a Super Admin back on.
            if ($account->full_access && ! $me->isMotherAdmin() && ! $me->full_access) {
                return;
            }

            // An emergency suspension (mother admin) is lifted only from the Emergency page.
            if ($account->emergency_suspended && ! $me->isMotherAdmin()) {
                return;
            }

            $reason = $account->suspension_reason;
            $account->forceFill(['disabled_at' => null, 'suspension_reason' => null, 'emergency_suspended' => false])->save();
            app(AuditLogger::class)->record($account, 'reinstated', ['suspension_reason' => $reason], [], 'Switched back on');
            $count++;
        });

        return back()->with('success', $count > 0 ? "{$count} account(s) switched back on." : 'Nobody was switched back on (people who have left, and emergency suspensions, stay off; only a Super Admin can switch on a Super Admin).');
    }

    /** Creating and switching off logins is a separate permission from editing records. */
    private function mayManageAccounts(Request $request): void
    {
        abort_unless($request->user('admin')->canAccess('employees.accounts'), 403, 'You may not create or suspend accounts.');
    }

    public function create(Request $request): Response
    {
        $this->mayManageAccounts($request);

        return Inertia::render('Admin/Employee/Form', ['employee' => null] + $this->choices());
    }

    public function store(Request $request): RedirectResponse
    {
        $this->mayManageAccounts($request);
        $validated = $request->validate($this->rules() + [
            'email' => ['required', 'email', 'max:255', Rule::unique('admin.admins', 'email')],
            'password' => ['required', Password::defaults()],
        ]);

        // One step: if the managers are refused, the new login and record are not kept either.
        $employee = DB::connection('admin')->transaction(function () use ($validated): Employee {
            $employee = $this->org->hire($validated['email'], $validated['password'], $this->profile($validated));
            // HR chose this first password, so its owner must replace it at the first sign-in.
            $employee->account->forceFill(['must_change_password' => true])->save();
            $this->applyManagers($employee, $validated);

            return $employee;
        });

        return redirect()->route('admin.employees.edit', $employee)->with('success', "{$employee->full_name} was added. Give them CMS access under Admins if they need it.");
    }

    /**
     * Departments besides the main one (ORG-08).
     */
    public function departments(Request $request, Employee $employee): RedirectResponse
    {
        $ids = $request->validate(['department_ids' => ['present', 'array'], 'department_ids.*' => ['integer', 'exists:admin.departments,id']])['department_ids'];
        $table = DB::connection('admin')->table('employee_departments');

        DB::connection('admin')->transaction(function () use ($table, $employee, $ids): void {
            $table->clone()->where('employee_id', $employee->id)->delete();
            $table->clone()->insert(collect($ids)->unique()->reject(fn ($id): bool => (int) $id === $employee->department_id)
                ->map(fn ($id): array => ['employee_id' => $employee->id, 'department_id' => (int) $id])->values()->all());
        });

        return back()->with('success', 'Saved.');
    }

    /**
     * Off days for one person; an empty choice puts them back on the company's days (ATT-05).
     */
    public function offDays(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate(['own' => ['required', 'boolean'], 'days' => ['array', 'max:6', 'required_if:own,1,true'], 'days.*' => ['integer', 'between:0,6', 'distinct']]);

        $employee->forceFill(['weekly_off_days' => $validated['own'] ? array_values(array_unique($validated['days'] ?? [])) : null])->save();

        return back()->with('success', 'Saved.');
    }

    public function extraFields(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate(['values' => ['present', 'array'], 'values.*' => ['nullable', 'string', 'max:1000']]);
        ProfileFields::save($employee, $validated['values']);

        return back()->with('success', 'Saved.');
    }

    public function addExtraField(Request $request): RedirectResponse
    {
        $validated = $request->validate(['label' => ['required', 'string', 'max:120']]);
        DB::connection('admin')->table('profile_fields')->insert($validated + ['created_at' => now(), 'updated_at' => now()]);

        return back()->with('success', 'Field added for every employee.');
    }

    /**
     * Details this person may not see, because a Super Admin kept them back (PRM-13).
     *
     * @return array<int, string>
     */
    private function hiddenFrom(Request $request): array
    {
        $admin = $request->user('admin');

        if ($admin->is_super_admin || $admin->full_access) {
            return [];
        }

        return collect(config('security.privacy'))->filter(fn (array $fields, string $key): bool => AgencySettings::int("privacy.{$key}") === 1)->flatten()->all();
    }

    public function edit(Request $request, Employee $employee): Response
    {
        $employee->load(['account:id,email', 'secondaryManagers:id']);
        SensitiveView::record($employee);
        $hidden = $this->hiddenFrom($request);

        return Inertia::render('Admin/Employee/Form', [
            'can' => ['discipline' => $request->user('admin')->canAccess('employees.discipline'), 'view_as' => $request->user('admin')->isMotherAdmin() || $request->user('admin')->full_access],
            'hidden_fields' => $hidden,
            'employee' => array_replace([
                'id' => $employee->id,
                'email' => $employee->account->email,
                'employee_code' => $employee->employee_code,
                'full_name' => $employee->full_name,
                'personal_email' => $employee->personal_email,
                'phone' => $employee->phone,
                'present_address' => $employee->present_address,
                'permanent_address' => $employee->permanent_address,
                'date_of_birth' => $employee->date_of_birth,
                // The NID is never sent back: only its last four digits, so it can be replaced but not read here.
                'nid_hint' => $employee->nid === null ? null : '••••'.substr($employee->nid, -4),
                'blood_group' => $employee->blood_group,
                'qualifications' => $employee->getAttribute('qualifications'),
                'software_skills' => $employee->getAttribute('software_skills'),
                'portfolio_links' => $employee->getAttribute('portfolio_links'),
                'emergency_contact_name' => $employee->emergency_contact_name,
                'emergency_contact_phone' => $employee->emergency_contact_phone,
                'department_id' => $employee->department_id,
                'designation_id' => $employee->designation_id,
                'employment_type_id' => $employee->employment_type_id,
                'reports_to_employee_id' => $employee->reports_to_employee_id,
                'secondary_manager_ids' => $employee->secondaryManagers->pluck('id')->all(),
                'joined_on' => $employee->joined_on->toDateString(),
                'probation_ends_on' => $employee->probation_ends_on?->toDateString(),
                'contract_ends_on' => $employee->contract_ends_on?->toDateString(),
                'extra_fields' => ProfileFields::for($employee),
                'weekly_off_days' => $employee->weekly_off_days,
                'joining_template_id' => $employee->employmentType?->getAttribute('joining_template_id'),
                'other_department_ids' => array_values(array_diff($employee->departmentIds(), [$employee->department_id])),
                'timeline' => $employee->events()->get()->map(fn ($e): array => ['id' => $e->id, 'on' => $e->happened_on->toDateString(), 'detail' => $e->detail])->all(),
                'status' => $employee->status,
                'is_team_leader' => $employee->isTeamLeader(),
            ], array_fill_keys($hidden, null)),
        ] + $this->choices($employee));
    }

    public function update(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate($this->rules($employee));
        $profile = $this->profile($validated);

        // What they cannot see they cannot change either.
        $profile = array_diff_key($profile, array_flip($this->hiddenFrom($request)));

        // A Team Leader must work in the department they lead.
        if ($profile['department_id'] !== $employee->department_id && $employee->isTeamLeader()) {
            throw ValidationException::withMessages(['department_id' => 'This person is a Team Leader. Choose another Team Leader for their department before moving them.']);
        }

        // Leave the saved NID alone when the field is left empty.
        if (empty($validated['nid'])) {
            unset($profile['nid']);
        }

        // All or nothing: if the managers are refused, no other change is kept either.
        DB::connection('admin')->transaction(function () use ($employee, $profile, $validated): void {
            $employee->update($profile);
            $employee->account()->update(['name' => $profile['full_name']]);

            $this->applyManagers($employee->refresh(), $validated);
        });

        return back()->with('success', 'Employee saved.');
    }

    /**
     * @return array<string, mixed>
     */
    private function rules(?Employee $employee = null): array
    {
        return [
            'employee_code' => ['required', 'string', 'max:32', Rule::unique('admin.employees', 'employee_code')->ignore($employee?->id)],
            'full_name' => ['required', 'string', 'max:255'],
            'personal_email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:32'],
            'present_address' => ['nullable', 'string', 'max:1000'],
            'permanent_address' => ['nullable', 'string', 'max:1000'],
            'date_of_birth' => ['nullable', 'date', 'before:today'],
            'nid' => ['nullable', 'string', 'max:32'],
            'blood_group' => ['nullable', Rule::in(self::BLOOD_GROUPS)],
            'qualifications' => ['nullable', 'string', 'max:3000'],
            'software_skills' => ['nullable', 'string', 'max:3000'],
            'portfolio_links' => ['nullable', 'string', 'max:3000'],
            'emergency_contact_name' => ['nullable', 'string', 'max:255'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:32'],
            'department_id' => ['required', 'integer', Rule::exists('admin.departments', 'id')->whereNull('deleted_at')],
            'designation_id' => ['required', 'integer', Rule::exists('admin.designations', 'id')->whereNull('deleted_at')],
            'employment_type_id' => ['required', 'integer', Rule::exists('admin.employment_types', 'id')->whereNull('deleted_at')],
            'joined_on' => ['required', 'date'],
            'probation_ends_on' => ['nullable', 'date', 'after:joined_on'],
            'contract_ends_on' => ['nullable', 'date', 'after:joined_on'],
            'reports_to_employee_id' => ['nullable', 'integer', Rule::exists('admin.employees', 'id')->whereNull('deleted_at')->whereIn('status', ['active', 'offboarding'])],
            'secondary_manager_ids' => ['nullable', 'array', 'max:10'],
            'secondary_manager_ids.*' => ['integer', 'distinct', Rule::exists('admin.employees', 'id')->whereNull('deleted_at')->whereIn('status', ['active', 'offboarding'])],
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array<string, mixed>
     */
    private function profile(array $validated): array
    {
        return collect($validated)->except(['email', 'password', 'roles', 'reports_to_employee_id', 'secondary_manager_ids'])->all();
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function applyManagers(Employee $employee, array $validated): void
    {
        $managerId = $validated['reports_to_employee_id'] ?? null;
        $this->org->setManager($employee, $managerId === null ? null : Employee::findOrFail($managerId));

        $this->org->setSecondaryManagers($employee->refresh(), Employee::query()->whereIn('id', $validated['secondary_manager_ids'] ?? [])->get()->all());
    }

    /**
     * @return array<string, mixed>
     */
    private function choices(?Employee $editing = null): array
    {
        return [
            'departments' => Department::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'designations' => Designation::query()->orderBy('name')->get(['id', 'name', 'department_id']),
            'employmentTypes' => EmploymentType::query()->orderBy('name')->get(['id', 'name']),
            'bloodGroups' => self::BLOOD_GROUPS,
            'colleagues' => Employee::query()
                ->when($editing, fn ($q) => $q->whereKeyNot($editing->id))
                ->where('status', 'active')
                ->orderBy('full_name')
                ->get(['id', 'full_name', 'employee_code'])
                ->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name, 'code' => $e->employee_code]),
        ];
    }
}
