<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\Meeting;
use App\Models\MeetingAction;
use App\Models\Project;
use App\Models\SubProject;
use App\Models\User;
use App\Support\Finance\Expenses;
use App\Support\Meetings\Meetings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * An employee's meetings. Only the organizer and invited people can see one.
 */
class MeetingController extends Controller
{
    public function __construct(private readonly Meetings $meetings) {}

    public function index(Request $request, Expenses $expenses): Response|RedirectResponse
    {
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        // The projects someone works on are the ones they may call a meeting about.
        $projects = $expenses->projectsFor($employee);
        $clients = User::query()->whereIn('company_id', $projects->pluck('company_id')->unique())->orderBy('name')->get(['id', 'name', 'company_id']);
        $mine = Meeting::query()->whereHas('attendees', fn ($q) => $q->where('employee_id', $employee->id));
        $row = fn (Meeting $m): array => [
            'id' => $m->id,
            'title' => $m->title,
            'when' => $m->starts_at->copy()->timezone(Meetings::TIMEZONE)->format('D d M Y, H:i'),
            'organizer' => $m->organizer_name,
            'status' => $m->status,
        ];

        return Inertia::render('Staff/Meetings', [
            'upcoming' => (clone $mine)->where('starts_at', '>=', now()->subHours(2))->orderBy('starts_at')->get()->map($row)->all(),
            'past' => (clone $mine)->where('starts_at', '<', now()->subHours(2))->orderByDesc('starts_at')->limit(15)->get()->map($row)->all(),
            'employees' => Employee::query()->where('status', 'active')->where('id', '!=', $employee->id)->orderBy('full_name')->get()->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name])->all(),
            'projects' => $projects->map(fn (Project $p): array => [
                'id' => $p->id,
                'name' => "{$p->reference} {$p->name}",
                'clients' => $clients->where('company_id', $p->company_id)->map(fn (User $u): array => ['id' => $u->id, 'name' => $u->name])->values()->all(),
            ])->values()->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'agenda' => ['nullable', 'string', 'max:5000'],
            'starts_at' => ['required', 'date'],
            'duration_minutes' => ['required', 'integer', 'min:5', 'max:480'],
            'location' => ['nullable', 'string', 'max:160'],
            'link' => ['nullable', 'url:http,https', 'max:500'],
            'project_id' => ['nullable', 'string'],
            'repeat' => ['nullable', 'in:weekly,fortnightly,monthly'],
            'times' => ['nullable', 'integer', 'min:2', 'max:26'],
            'employee_ids' => ['array'],
            'employee_ids.*' => ['integer'],
            'user_ids' => ['array'],
            'user_ids.*' => ['integer'],
        ]);
        $employee = $this->employee($request);

        if (! empty($validated['project_id']) && ! app(Expenses::class)->projectsFor($employee)->pluck('id')->contains($validated['project_id'])) {
            return back()->withErrors(['project_id' => 'Pick a project you work on.']);
        }

        $meeting = $this->meetings->schedule($employee, $validated, $validated['employee_ids'] ?? [], $validated['user_ids'] ?? []);

        return redirect()->route('staff.meetings.show', $meeting->id)->with('success', 'Meeting set up. Invitations sent.');
    }

    public function show(Request $request, Meeting $meeting): Response
    {
        $employee = $this->invited($request, $meeting);
        $meeting->load(['attendees', 'actions']);
        $names = Employee::query()->pluck('full_name', 'id');
        $clientNames = User::query()->whereIn('id', $meeting->attendees->pluck('user_id')->filter())->pluck('name', 'id');

        return Inertia::render('Staff/Meeting', [
            'meeting' => [
                'id' => $meeting->id,
                'title' => $meeting->title,
                'agenda' => $meeting->agenda,
                'when' => $meeting->starts_at->copy()->timezone(Meetings::TIMEZONE)->format('D d M Y, H:i'),
                'duration' => $meeting->duration_minutes,
                'location' => $meeting->location,
                'link' => $meeting->link,
                'organizer' => $meeting->organizer_name,
                'status' => $meeting->status,
                'repeats' => $meeting->series_id !== null,
                'minutes' => $meeting->minutes,
            ],
            'is_organizer' => $meeting->organizer_employee_id === $employee->id,
            'my_response' => $meeting->attendees->firstWhere('employee_id', $employee->id)?->response,
            'attendees' => $meeting->attendees->map(fn ($a): array => [
                'name' => $a->employee_id !== null ? ($names[$a->employee_id] ?? '?') : (($clientNames[$a->user_id] ?? '?').' (client)'),
                'response' => $a->response,
            ])->all(),
            'actions' => $meeting->actions->map(fn (MeetingAction $a): array => [
                'id' => $a->id,
                'title' => $a->title,
                'assignee' => $a->assignee_employee_id === null ? null : ($names[$a->assignee_employee_id] ?? null),
                'due_on' => $a->due_on?->toDateString(),
                'is_task' => $a->project_task_id !== null,
                'done' => $a->done_at !== null,
            ])->all(),
            'employees' => Employee::query()->where('status', 'active')->orderBy('full_name')->get()->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name])->all(),
            'sub_projects' => $meeting->project_id === null ? [] : SubProject::query()->where('project_id', $meeting->project_id)->where('approval', '!=', 'rejected')->get(['id', 'name']),
        ]);
    }

    public function respond(Request $request, Meeting $meeting): RedirectResponse
    {
        $employee = $this->invited($request, $meeting);
        $validated = $request->validate(['response' => ['required', 'in:yes,no']]);

        $meeting->attendees()->where('employee_id', $employee->id)->update(['response' => $validated['response'], 'updated_at' => now()]);

        return back();
    }

    public function minutes(Request $request, Meeting $meeting): RedirectResponse
    {
        $validated = $request->validate(['minutes' => ['nullable', 'string', 'max:20000']]);
        $this->meetings->saveMinutes($meeting, $this->invited($request, $meeting), $validated['minutes'] ?? null);

        return back()->with('success', 'Notes saved.');
    }

    public function cancel(Request $request, Meeting $meeting): RedirectResponse
    {
        $this->meetings->cancel($meeting, $this->invited($request, $meeting), $request->boolean('and_later'));

        return back()->with('success', 'Meeting cancelled.');
    }

    public function addAction(Request $request, Meeting $meeting): RedirectResponse
    {
        $validated = $request->validate(['title' => ['required', 'string', 'max:255'], 'assignee_employee_id' => ['nullable', 'integer'], 'due_on' => ['nullable', 'date']]);

        $this->meetings->addAction($meeting, $this->invited($request, $meeting), $validated['title'], $validated['assignee_employee_id'] ?? null, $validated['due_on'] ?? null);

        return back();
    }

    public function toggleAction(Request $request, Meeting $meeting, MeetingAction $action): RedirectResponse
    {
        $employee = $this->invited($request, $meeting);
        abort_unless($action->meeting_id === $meeting->id, 404);
        abort_unless($meeting->organizer_employee_id === $employee->id || $action->assignee_employee_id === $employee->id, 403);

        $action->update(['done_at' => $action->done_at === null ? now() : null]);

        return back();
    }

    public function actionToTask(Request $request, Meeting $meeting, MeetingAction $action): RedirectResponse
    {
        abort_unless($action->meeting_id === $meeting->id, 404);
        $validated = $request->validate(['sub_project_id' => ['required', 'string']]);

        $this->meetings->toTask($action, $meeting, $this->invited($request, $meeting), $validated['sub_project_id']);

        return back()->with('success', 'Added to the project as a task.');
    }

    private function employee(Request $request): Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->firstOrFail();
    }

    /**
     * The signed-in employee, who must be on the invitation.
     */
    private function invited(Request $request, Meeting $meeting): Employee
    {
        $employee = $this->employee($request);
        abort_unless($meeting->attendees()->where('employee_id', $employee->id)->exists(), 404);

        return $employee;
    }
}
