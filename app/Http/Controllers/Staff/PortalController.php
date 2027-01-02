<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Announcement;
use App\Models\AttendanceSetting;
use App\Models\Employee;
use App\Models\Policy;
use App\Models\ProfileChangeRequest;
use App\Models\ProjectTask;
use App\Rules\GenuineUpload;
use App\Support\AdminSections;
use App\Support\Announcements\Announcements;
use App\Support\Attendance\AttendanceClock;
use App\Support\Staff\ProfileFields;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The signed-in employee's own home and profile. It only ever shows the
 * signed-in person's own record: nothing here takes an employee id.
 *
 * Staff accounts without an employee record (the mother admin and Super
 * Admins, Tier 0 ORG-04) have no portal and go to the CMS.
 */
class PortalController extends Controller
{
    /**
     * @return array<string, mixed>|null
     */
    private function today(Employee $employee): ?array
    {
        $record = app(AttendanceClock::class)->open($employee);

        return $record === null ? null : [
            'started' => $record->started_at->timezone(AttendanceClock::TIMEZONE)->format('H:i'),
            'late_minutes' => $record->late_minutes,
            'source' => $record->start_source,
            'break' => app(AttendanceClock::class)->breaks($record) + ['allowed' => AttendanceSetting::current()->break_minutes],
        ];
    }

    public function home(Request $request): Response|RedirectResponse
    {
        $employee = $this->employee($request);

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        $admin = $employee->account;
        $employee->load(['department', 'designation', 'employmentType', 'manager.designation', 'secondaryManagers', 'directReports']);

        return Inertia::render('Staff/Home', [
            'employee' => [
                'name' => $employee->full_name,
                'code' => $employee->employee_code,
                'department' => data_get($employee, 'department.name') ?? '—',
                'designation' => data_get($employee, 'designation.name') ?? '—',
                'type' => data_get($employee, 'employmentType.name') ?? '—',
                'joined_on' => $employee->joined_on->toDateString(),
                'is_team_leader' => $employee->isTeamLeader(),
                'manager' => $employee->manager?->full_name,
                'secondary_managers' => $employee->secondaryManagers->pluck('full_name')->all(),
                'team' => $employee->directReports->where('status', 'active')->map(fn (Employee $e): array => ['name' => $e->full_name])->values()->all(),
            ],
            'today' => $this->today($employee),
            'tasks' => ProjectTask::query()->with('subProject.project')
                ->whereIn('id', DB::table('project_task_assignees')->where('employee_id', $employee->id)->select('project_task_id'))
                ->whereHas('subProject', fn ($q) => $q->where('approval', 'approved'))
                ->whereHas('status', fn ($q) => $q->where('is_finished', false))
                ->orderByRaw('due_on asc nulls last')->limit(5)->get()
                ->map(fn (ProjectTask $t): array => ['id' => $t->id, 'title' => $t->title, 'due_on' => $t->due_on?->toDateString()])->all(),
            'layout' => [
                'order' => $admin->getAttribute('home_layout')['order'] ?? [],
                'hidden' => $admin->getAttribute('home_layout')['hidden'] ?? [],
            ],
            'policies_waiting' => Policy::query()->where('is_active', true)
                ->whereNotIn('id', DB::connection('admin')->table('policy_acknowledgements')->where('employee_id', $employee->id)->select('policy_id'))
                ->count(),
            'announcement' => app(Announcements::class)->forEmployee($employee)->first(fn (Announcement $a): bool => $a->created_at->gt(now()->subDays(7)))?->only(['title']),
            'links' => [
                'cms' => $this->hasCmsAccess($admin),
                'meals' => $admin->canAccess('meal-management'),
            ],
        ]);
    }

    public function profile(Request $request): Response|RedirectResponse
    {
        $employee = $this->employee($request);

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        return Inertia::render('Staff/Profile', [
            'extra_fields' => array_values(array_filter(ProfileFields::for($employee), fn (array $f): bool => $f['value'] !== '')),
            'profile' => [
                'name' => $employee->full_name,
                'code' => $employee->employee_code,
                'email' => $employee->account->email,
                'department' => data_get($employee, 'department.name') ?? '—',
                'designation' => data_get($employee, 'designation.name') ?? '—',
                'phone' => $employee->phone,
                'personal_email' => $employee->personal_email,
                'present_address' => $employee->present_address,
                'permanent_address' => $employee->permanent_address,
                'emergency_contact_name' => $employee->emergency_contact_name,
                'emergency_contact_phone' => $employee->emergency_contact_phone,
                'nid_hint' => $employee->nid === null ? null : '••••'.substr($employee->nid, -4),
                'qualifications' => $employee->getAttribute('qualifications'),
                'software_skills' => $employee->getAttribute('software_skills'),
                'portfolio_links' => $employee->getAttribute('portfolio_links'),
            ],
        ]);
    }

    /**
     * Employees change their own contact and emergency details freely. Their
     * name, ID, NID, job and department are HR's to change (Tier 2 HR-02 A).
     */
    /**
     * Name, NID, bank details and the qualifications, software and portfolio sections need HR's approval.
     */
    public function requestChange(Request $request): RedirectResponse
    {
        $employee = $this->employee($request) ?? abort(403);
        $changes = array_filter($request->validate([
            'full_name' => ['nullable', 'string', 'max:255'],
            'nid' => ['nullable', 'string', 'max:30'],
            'bank_name' => ['nullable', 'string', 'max:120'],
            'bank_account_number' => ['nullable', 'string', 'max:60'],
            'qualifications' => ['nullable', 'string', 'max:3000'],
            'software_skills' => ['nullable', 'string', 'max:3000'],
            'portfolio_links' => ['nullable', 'string', 'max:3000'],
        ]), 'filled');

        if ($changes === []) {
            return back()->withErrors(['full_name' => 'Fill in what should change.']);
        }

        DB::connection('admin')->transaction(function () use ($employee, $changes): void {
            // Sent twice at once: only one request is left waiting.
            Employee::query()->whereKey($employee->id)->lockForUpdate()->first();
            ProfileChangeRequest::query()->where('employee_id', $employee->id)->where('status', 'pending')->delete();
            ProfileChangeRequest::create(['employee_id' => $employee->id, 'changes' => $changes]);
        });

        return back()->with('success', 'Sent to HR. Nothing changes until they approve.');
    }

    public function uploadImage(Request $request, string $kind): RedirectResponse
    {
        $employee = $this->employee($request) ?? abort(403);
        $request->validate(['file' => ['required', 'file', 'mimes:jpg,jpeg,png', new GenuineUpload, 'max:2048']]);

        $column = $kind === 'photo' ? 'photo_path' : 'signature_path';
        $old = $employee->getAttribute($column);
        $employee->forceFill([$column => $request->file('file')->store("employee-images/{$employee->id}", 'local')])->save();

        if ($old !== null) {
            Storage::disk('local')->delete($old);
        }

        return back()->with('success', 'Uploaded.');
    }

    public function image(Request $request, string $kind): StreamedResponse
    {
        $path = $this->employee($request)?->getAttribute($kind === 'photo' ? 'photo_path' : 'signature_path');
        abort_unless($path !== null && Storage::disk('local')->exists($path), 404);

        return Storage::disk('local')->response($path);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $employee = $this->employee($request);
        abort_if($employee === null, 404);

        $employee->update($request->validate([
            'phone' => ['nullable', 'string', 'max:32'],
            'personal_email' => ['nullable', 'email', 'max:255'],
            'present_address' => ['nullable', 'string', 'max:1000'],
            'permanent_address' => ['nullable', 'string', 'max:1000'],
            'emergency_contact_name' => ['nullable', 'string', 'max:255'],
            'emergency_contact_phone' => ['nullable', 'string', 'max:32'],
        ]));

        return back()->with('success', 'Your details were saved.');
    }

    private function employee(Request $request): ?Employee
    {
        /** @var Admin $admin */
        $admin = $request->user('admin');

        return Employee::query()->where('admin_id', $admin->getKey())->first();
    }

    public function saveLayout(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'order' => ['present', 'array', 'max:20'],
            'order.*' => ['string', 'max:20'],
            'hidden' => ['present', 'array', 'max:20'],
            'hidden.*' => ['string', 'max:20'],
        ]);

        // Saved quietly: an arrangement of boxes is not something to audit.
        $request->user('admin')->forceFill(['home_layout' => $validated])->saveQuietly();

        return back();
    }

    private function hasCmsAccess(Admin $admin): bool
    {
        return AdminSections::forAdmin($admin) !== [];
    }
}
