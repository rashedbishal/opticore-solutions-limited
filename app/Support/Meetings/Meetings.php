<?php

namespace App\Support\Meetings;

use App\Models\Employee;
use App\Models\Meeting;
use App\Models\MeetingAction;
use App\Models\Project;
use App\Models\SubProject;
use App\Models\User;
use App\Support\Orders\OrderNotifications;
use App\Support\Projects\Projects;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Meetings: any employee can call one, with colleagues and, for a project, the
 * client's people. Invitations and reminders go by email. The organizer keeps
 * the minutes and action items, which can become project tasks.
 */
class Meetings
{
    public const TIMEZONE = 'Asia/Dhaka';

    public function __construct(private readonly OrderNotifications $notifications, private readonly Projects $projects) {}

    /**
     * @param  array<string, mixed>  $data  title, agenda, starts_at (Dhaka time), duration_minutes, location, link, project_id
     * @param  array<int, int>  $employeeIds
     * @param  array<int, int>  $userIds
     */
    public function schedule(Employee $organizer, array $data, array $employeeIds, array $userIds): Meeting
    {
        $startsAt = Carbon::parse((string) $data['starts_at'], self::TIMEZONE)->utc();

        if ($startsAt->isPast()) {
            throw ValidationException::withMessages(['starts_at' => 'Pick a time in the future.']);
        }

        $project = empty($data['project_id']) ? null : Project::withoutGlobalScopes()->find($data['project_id']);

        // Only people of the project's own client company may be invited.
        $clients = $userIds === [] ? collect() : User::query()->whereIn('id', $userIds)->where('company_id', $project?->company_id)->whereNotNull('company_id')->get();

        if ($clients->count() !== count(array_unique($userIds))) {
            throw ValidationException::withMessages(['user_ids' => "Clients can only join a meeting about their own company's project."]);
        }

        $staff = Employee::query()->whereIn('id', [...$employeeIds, $organizer->id])->where('status', 'active')->with('account')->get();

        $meeting = DB::transaction(function () use ($organizer, $data, $startsAt, $project, $clients, $staff): Meeting {
            $meeting = Meeting::create([
                'title' => $data['title'],
                'agenda' => $data['agenda'] ?? null,
                'starts_at' => $startsAt,
                'duration_minutes' => $data['duration_minutes'] ?? 30,
                'location' => $data['location'] ?? null,
                'link' => $data['link'] ?? null,
                'organizer_employee_id' => $organizer->id,
                'organizer_name' => $organizer->full_name,
                'project_id' => $project?->id,
                'status' => 'scheduled',
            ]);

            foreach ($staff as $employee) {
                $meeting->attendees()->create(['employee_id' => $employee->id, 'response' => $employee->id === $organizer->id ? 'yes' : 'pending']);
            }

            foreach ($clients as $client) {
                $meeting->attendees()->create(['user_id' => $client->id, 'response' => 'pending']);
            }

            return $meeting;
        });

        $this->tell($meeting, "Invitation: {$meeting->title}", 'You are invited to a meeting', $organizer->id);

        return $meeting;
    }

    public function cancel(Meeting $meeting, Employee $by): void
    {
        $this->ensureOrganizer($meeting, $by);
        $meeting->update(['status' => 'cancelled']);
        $this->tell($meeting, "Cancelled: {$meeting->title}", 'A meeting was cancelled', $by->id);
    }

    public function saveMinutes(Meeting $meeting, Employee $by, ?string $minutes): void
    {
        $this->ensureOrganizer($meeting, $by);
        $meeting->update(['minutes' => $minutes]);
    }

    public function addAction(Meeting $meeting, Employee $by, string $title, ?int $assigneeId, ?string $dueOn): MeetingAction
    {
        $this->ensureOrganizer($meeting, $by);

        if ($assigneeId !== null && ! Employee::query()->whereKey($assigneeId)->where('status', 'active')->exists()) {
            throw ValidationException::withMessages(['assignee_employee_id' => 'Choose an active employee.']);
        }

        return $meeting->actions()->create(['title' => $title, 'assignee_employee_id' => $assigneeId, 'due_on' => $dueOn]);
    }

    /**
     * Turn an action item into a task on one of the project's sub-projects.
     */
    public function toTask(MeetingAction $action, Meeting $meeting, Employee $by, string $subProjectId): void
    {
        $this->ensureOrganizer($meeting, $by);
        $sub = SubProject::query()->where('project_id', $meeting->project_id)->find($subProjectId);

        if ($sub === null || $action->project_task_id !== null) {
            throw ValidationException::withMessages(['sub_project_id' => 'Pick a part of this project for an action that is not a task yet.']);
        }

        DB::transaction(function () use ($action, $sub): void {
            $task = $this->projects->addTask($sub, $action->title, '1', $action->due_on?->toDateString());

            if ($action->assignee_employee_id !== null) {
                $this->projects->assign($task, [$action->assignee_employee_id]);
            }

            $action->update(['project_task_id' => $task->id]);
        });
    }

    /**
     * Email everyone about meetings starting within a day, once.
     */
    public function sendReminders(): int
    {
        $meetings = Meeting::query()->where('status', 'scheduled')->whereNull('reminded_at')
            ->whereBetween('starts_at', [now(), now()->addDay()])->get();

        foreach ($meetings as $meeting) {
            $meeting->update(['reminded_at' => now()]);
            $this->tell($meeting, "Reminder: {$meeting->title}", 'A meeting is coming up', null);
        }

        return $meetings->count();
    }

    public function ensureOrganizer(Meeting $meeting, Employee $employee): void
    {
        abort_unless($meeting->organizer_employee_id === $employee->id, 403);
    }

    private function tell(Meeting $meeting, string $subject, string $headline, ?int $exceptEmployeeId): void
    {
        $when = $meeting->starts_at->copy()->timezone(self::TIMEZONE)->format('D d M Y, H:i');
        $lines = array_values(array_filter([
            "{$meeting->title}, {$when} (Dhaka time), {$meeting->duration_minutes} minutes. Called by {$meeting->organizer_name}.",
            $meeting->location ? "Where: {$meeting->location}" : null,
            $meeting->link ? "Link: {$meeting->link}" : null,
        ]));

        $attendees = $meeting->attendees()->where('response', '!=', 'no')->get();

        Employee::query()->whereIn('id', $attendees->pluck('employee_id')->filter())->with('account')->get()
            ->reject(fn (Employee $e): bool => $e->id === $exceptEmployeeId || $e->account === null)
            ->each(fn (Employee $e) => $this->notifications->toStaff($e->account, $subject, $headline, $lines, 'Open the meeting', route('staff.meetings.show', $meeting->id)));

        User::query()->whereIn('id', $attendees->pluck('user_id')->filter())->get()
            ->each(fn (User $u) => $this->notifications->toPerson($u->email, $u->name, $subject, $headline, $lines, 'See my meetings', route('meetings.index')));
    }
}
