<?php

namespace App\Support\Announcements;

use App\Models\Admin;
use App\Models\Announcement;
use App\Models\Department;
use App\Models\Employee;
use App\Models\User;
use App\Support\Orders\OrderNotifications;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Announcements to staff. Who may write to whom: a Super Admin (or the mother
 * admin) to anyone; someone holding the `announcements` permission (HR) to all
 * employees; a Team Leader to their own department only. Only a Super Admin
 * picks several departments, named people, or every Team Leader.
 */
class Announcements
{
    public function __construct(private readonly OrderNotifications $notifications) {}

    public const WIDE = ['departments', 'people', 'team_leaders', 'clients', 'client_list'];

    public const CLIENT = ['clients', 'client_list'];

    public function mayPost(Admin $admin, string $audience, ?int $departmentId): bool
    {
        if ($admin->is_super_admin || $admin->full_access) {
            return true;
        }

        if (in_array($audience, self::WIDE, true)) {
            return false;
        }

        if ($audience === 'all') {
            return $admin->canAccess('announcements');
        }

        $self = Employee::query()->where('admin_id', $admin->getKey())->first();

        return $departmentId !== null && $self !== null && $self->isTeamLeader() && $self->department_id === $departmentId;
    }

    public function canPostAnything(Admin $admin): bool
    {
        return $admin->is_super_admin || $admin->full_access || $admin->canAccess('announcements')
            || Employee::query()->where('admin_id', $admin->getKey())->get()->contains(fn (Employee $e): bool => $e->isTeamLeader());
    }

    /**
     * @param  array<int, int>  $targetIds  department ids ("departments") or employee ids ("people")
     */
    public function post(Admin $by, string $title, string $body, string $audience, ?int $departmentId, bool $track, array $targetIds = []): Announcement
    {
        $targetIds = array_values(array_unique(array_map('intval', $targetIds)));

        if (! in_array($audience, ['all', 'department', ...self::WIDE], true)
            || ($audience === 'department' && $departmentId === null)
            || (in_array($audience, ['departments', 'people', 'client_list'], true) && $targetIds === [])) {
            throw ValidationException::withMessages(['audience' => 'Choose who should get this.']);
        }

        if (! $this->mayPost($by, $audience, $audience === 'department' ? $departmentId : null)) {
            throw ValidationException::withMessages(['audience' => 'You cannot send to that group.']);
        }

        if (in_array($audience, self::CLIENT, true)) {
            return $this->postToClients($by, $title, $body, $audience, $targetIds);
        }

        $recipients = Employee::query()->where('status', 'active')
            ->when($audience === 'department', fn ($q) => $q->inDepartments([$departmentId]))
            ->when($audience === 'departments', fn ($q) => $q->inDepartments($targetIds))
            ->when($audience === 'people', fn ($q) => $q->whereIn('employees.id', $targetIds))
            ->when($audience === 'team_leaders', fn ($q) => $q->whereIn('employees.id', Department::query()->whereNotNull('team_leader_employee_id')->pluck('team_leader_employee_id')))
            ->with('account')->get();

        $announcement = Announcement::create([
            'title' => $title,
            'body' => $body,
            'audience' => $audience,
            'department_id' => $audience === 'department' ? $departmentId : null,
            'target_ids' => in_array($audience, ['departments', 'people'], true) ? $targetIds : null,
            'track_reads' => $track,
            'sender_admin_id' => $by->getKey(),
            'sender_name' => $by->name,
            'recipient_count' => $recipients->count(),
        ]);

        foreach ($recipients as $employee) {
            if ($employee->account !== null) {
                $this->notifications->toStaff($employee->account, $title, $title, [$body, "From {$by->name}."], 'Open the staff portal', route('staff.announcements'));
            }
        }

        return $announcement;
    }

    /**
     * To client accounts, by email and as a notice on their dashboard until
     * they close it. Super Admins only (checked by the caller through mayPost).
     *
     * @param  array<int, int>  $userIds
     */
    private function postToClients(Admin $by, string $title, string $body, string $audience, array $userIds): Announcement
    {
        $clients = User::query()->whereNotNull('email_verified_at')
            ->when($audience === 'client_list', fn ($q) => $q->whereIn('id', $userIds))->get(['id', 'name', 'email']);

        $announcement = Announcement::create([
            'title' => $title,
            'body' => $body,
            'audience' => $audience,
            'target_ids' => $audience === 'client_list' ? $userIds : null,
            'track_reads' => false,
            'sender_admin_id' => $by->getKey(),
            'sender_name' => $by->name,
            'recipient_count' => $clients->count(),
        ]);

        foreach ($clients as $client) {
            $this->notifications->toPerson($client->email, $client->name, $title, $title, [$body], 'Open my dashboard', route('dashboard'));
        }

        return $announcement;
    }

    /**
     * Notices for a client's dashboard: recent, not closed, sent after they joined.
     *
     * @return array<int, array{id: int, title: string, body: string, sent: string}>
     */
    public function noticesFor(User $user): array
    {
        $closed = DB::table('client_announcement_dismissals')->where('user_id', $user->id)->pluck('announcement_id')->all();

        return Announcement::query()->whereIn('audience', self::CLIENT)->where('created_at', '>=', max($user->created_at ?? now()->subYear(), now()->subDays(30)))
            ->latest()->limit(20)->get()
            ->filter(fn (Announcement $a): bool => ! in_array($a->id, $closed, true) && ($a->audience === 'clients' || in_array($user->id, $a->target_ids ?? [], true)))
            ->take(5)->map(fn (Announcement $a): array => ['id' => $a->id, 'title' => $a->title, 'body' => $a->body, 'sent' => $a->created_at->toDateString()])->values()->all();
    }

    public function dismiss(User $user, int $announcementId): void
    {
        if (Announcement::query()->whereKey($announcementId)->whereIn('audience', self::CLIENT)->exists()) {
            DB::table('client_announcement_dismissals')->insertOrIgnore(['user_id' => $user->id, 'announcement_id' => $announcementId, 'created_at' => now(), 'updated_at' => now()]);
        }
    }

    /**
     * Announcements a given employee should see, newest first.
     *
     * @return Collection<int, Announcement>
     */
    public function forEmployee(Employee $employee): Collection
    {
        $mine = $employee->departmentIds();
        $leads = $employee->isTeamLeader();

        return Announcement::query()
            ->where('created_at', '>=', $employee->created_at ?? now()->subYears(10))
            ->latest()->limit(300)->get()
            ->filter(fn (Announcement $a): bool => match ($a->audience) {
                'all' => true,
                'department' => in_array($a->department_id, $mine, true),
                'departments' => array_intersect($a->target_ids ?? [], $mine) !== [],
                'people' => in_array($employee->id, $a->target_ids ?? [], true),
                'team_leaders' => $leads,
                default => false,
            })->take(50)->values();
    }

    public function markRead(Announcement $announcement, Employee $employee): void
    {
        if ($announcement->track_reads) {
            DB::connection('admin')->table('announcement_reads')->insertOrIgnore(['announcement_id' => $announcement->id, 'employee_id' => $employee->id, 'read_at' => now()]);
        }
    }

    public function readCount(Announcement $announcement): int
    {
        return DB::connection('admin')->table('announcement_reads')->where('announcement_id', $announcement->id)->count();
    }
}
