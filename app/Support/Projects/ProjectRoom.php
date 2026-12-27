<?php

namespace App\Support\Projects;

use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectMessage;
use App\Models\User;
use App\Support\Orders\OrderNotifications;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * The conversation on a project. Internal messages are filtered out of every
 * client query, here and nowhere else.
 */
class ProjectRoom
{
    public function __construct(private readonly OrderNotifications $notifications) {}

    public function isClientMember(string $projectId, int $userId): bool
    {
        if (DB::table('project_room_members')->where('project_id', $projectId)->where('user_id', $userId)->exists()) {
            return true;
        }

        // A project nobody from the client was ever added to (made from an order): the people of the owning company
        // are its client members, so they can write and be reminded.
        if ($this->ensureClientMembers($projectId)) {
            return DB::table('project_room_members')->where('project_id', $projectId)->where('user_id', $userId)->exists();
        }

        return false;
    }

    /**
     * Adds the owning company's people to a room that has no client member yet. Returns true when it did.
     */
    public function ensureClientMembers(string $projectId): bool
    {
        if (DB::table('project_room_members')->where('project_id', $projectId)->whereNotNull('user_id')->exists()) {
            return false;
        }

        $companyId = Project::withoutGlobalScopes()->whereKey($projectId)->value('company_id');

        if ($companyId === null) {
            return false;
        }

        $users = User::query()->where('company_id', $companyId)->pluck('id');

        foreach ($users as $userId) {
            DB::table('project_room_members')->insertOrIgnore(['project_id' => $projectId, 'user_id' => $userId, 'created_at' => now(), 'updated_at' => now()]);
        }

        return $users->isNotEmpty();
    }

    public function isStaffMember(string $projectId, int $employeeId): bool
    {
        return DB::table('project_room_members')->where('project_id', $projectId)->where('employee_id', $employeeId)->exists();
    }

    public function addEmployee(Project $project, int $employeeId): void
    {
        if (! Employee::query()->whereKey($employeeId)->where('status', 'active')->exists()) {
            throw ValidationException::withMessages(['employee_id' => 'Choose an active employee.']);
        }

        DB::table('project_room_members')->insertOrIgnore(['project_id' => $project->id, 'employee_id' => $employeeId, 'created_at' => now(), 'updated_at' => now()]);
    }

    public function addClient(Project $project, int $userId): void
    {
        // Only people of the company that owns the project.
        if (! User::query()->whereKey($userId)->where('company_id', $project->company_id)->exists()) {
            throw ValidationException::withMessages(['user_id' => 'That person is not from this client company.']);
        }

        DB::table('project_room_members')->insertOrIgnore(['project_id' => $project->id, 'user_id' => $userId, 'created_at' => now(), 'updated_at' => now()]);
    }

    public function remove(Project $project, int $memberRowId): void
    {
        DB::table('project_room_members')->where('project_id', $project->id)->where('id', $memberRowId)->delete();
    }

    public function post(Project $project, string $senderName, string $body, bool $fromClient, bool $internal, ?string $subProjectId, ?UploadedFile $file): ProjectMessage
    {
        if ($subProjectId !== null && ! $project->subProjects()->whereKey($subProjectId)->exists()) {
            throw ValidationException::withMessages(['sub_project_id' => 'That part belongs to another project.']);
        }

        $message = ProjectMessage::create([
            'project_id' => $project->id,
            'sub_project_id' => $subProjectId,
            'from_client' => $fromClient,
            'sender_name' => $senderName,
            'body' => $body,
            // A client can never write to the internal tab.
            'internal' => ! $fromClient && $internal,
            'attachment_path' => $file?->store("project-rooms/{$project->id}", 'local'),
            'attachment_name' => $file?->getClientOriginalName(),
        ]);

        if (! $fromClient && ! $message->internal) {
            $this->tellClients($project);
        }

        return $message;
    }

    /**
     * Remember that a member has seen everything they can see. People who are
     * not members of the room leave no trace.
     */
    public function markRead(string $projectId, ?int $employeeId, ?int $userId): void
    {
        $latest = ProjectMessage::query()->where('project_id', $projectId)
            ->when($userId !== null, fn ($q) => $q->where('internal', false))->max('id');

        if ($latest === null || ($employeeId === null && $userId === null)) {
            return;
        }

        DB::table('project_room_members')->where('project_id', $projectId)
            ->where($userId !== null ? 'user_id' : 'employee_id', $userId ?? $employeeId)
            ->update(['last_read_message_id' => $latest]);
    }

    /**
     * @return array<int, array{name: string, upTo: int}>
     */
    private function readers(string $projectId): array
    {
        $rows = DB::table('project_room_members')->where('project_id', $projectId)->whereNotNull('last_read_message_id')->get();
        $employees = Employee::query()->whereIn('id', $rows->pluck('employee_id')->filter())->pluck('full_name', 'id');
        $users = User::query()->whereIn('id', $rows->pluck('user_id')->filter())->pluck('name', 'id');

        return $rows->map(fn ($r): array => [
            'name' => $r->employee_id !== null ? (string) ($employees[$r->employee_id] ?? '?') : ($users[$r->user_id] ?? '?').' (client)',
            'upTo' => (int) $r->last_read_message_id,
        ])->all();
    }

    /**
     * @return array<int, array<string, mixed>> oldest first
     */
    public function messages(string $projectId, bool $forClient, ?string $search = null): array
    {
        // Who has read what is for staff only.
        $readers = $forClient ? [] : $this->readers($projectId);

        return ProjectMessage::query()->where('project_id', $projectId)
            ->when($forClient, fn ($q) => $q->where('internal', false))
            ->when($search !== null && trim($search) !== '', function ($q) use ($search): void {
                $like = '%'.addcslashes(trim((string) $search), '%_\\').'%';
                $q->where(fn ($w) => $w->where('body', 'ilike', $like)->orWhere('sender_name', 'ilike', $like)->orWhere('attachment_name', 'ilike', $like));
            })
            ->latest('id')->limit(200)->get()->reverse()->values()
            ->map(fn (ProjectMessage $m): array => [
                'id' => $m->id,
                'sender' => $m->sender_name,
                'from_client' => $m->from_client,
                'internal' => $m->internal,
                'sub_project_id' => $m->sub_project_id,
                'body' => $m->body,
                'file' => $m->attachment_name,
                'at' => $m->created_at->timezone('Asia/Dhaka')->format('d M H:i'),
            ] + ($forClient ? [] : [
                'seen_by' => array_values(array_map(fn (array $r): string => $r['name'], array_filter($readers, fn (array $r): bool => $r['upTo'] >= $m->id && $r['name'] !== $m->sender_name))),
            ]))->all();
    }

    /** At most one "new message" email per project per hour. */
    private function tellClients(Project $project): void
    {
        if (! Cache::add("project-room-mail:{$project->id}", true, now()->addHour())) {
            return;
        }

        $ids = DB::table('project_room_members')->where('project_id', $project->id)->whereNotNull('user_id')->pluck('user_id');

        User::query()->whereIn('id', $ids)->get()->each(fn (User $u) => $this->notifications->toPerson(
            $u->email, $u->name, "New message on {$project->reference}", 'You have a new message',
            ["There is a new message on {$project->name}."], 'Open my project', route('projects.show', $project->id),
        ));
    }
}
