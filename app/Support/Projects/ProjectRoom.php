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
        return DB::table('project_room_members')->where('project_id', $projectId)->where('user_id', $userId)->exists();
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
     * @return array<int, array<string, mixed>> oldest first
     */
    public function messages(string $projectId, bool $forClient): array
    {
        return ProjectMessage::query()->where('project_id', $projectId)
            ->when($forClient, fn ($q) => $q->where('internal', false))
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
            ])->all();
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
