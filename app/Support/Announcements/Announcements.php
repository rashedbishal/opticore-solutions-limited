<?php

namespace App\Support\Announcements;

use App\Models\Admin;
use App\Models\Announcement;
use App\Models\Employee;
use App\Support\Orders\OrderNotifications;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Announcements to staff. Who may write to whom: a Super Admin (or the mother
 * admin) to anyone; someone holding the `announcements` permission (HR) to all
 * employees; a Team Leader to their own department only.
 */
class Announcements
{
    public function __construct(private readonly OrderNotifications $notifications) {}

    public function mayPost(Admin $admin, string $audience, ?int $departmentId): bool
    {
        if ($admin->is_super_admin || $admin->full_access) {
            return true;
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

    public function post(Admin $by, string $title, string $body, string $audience, ?int $departmentId, bool $track): Announcement
    {
        if (! in_array($audience, ['all', 'department'], true) || ($audience === 'department' && $departmentId === null)) {
            throw ValidationException::withMessages(['audience' => 'Choose who should get this.']);
        }

        if (! $this->mayPost($by, $audience, $audience === 'department' ? $departmentId : null)) {
            throw ValidationException::withMessages(['audience' => 'You cannot send to that group.']);
        }

        $recipients = Employee::query()->where('status', 'active')->when($audience === 'department', fn ($q) => $q->where('department_id', $departmentId))->with('account')->get();

        $announcement = Announcement::create([
            'title' => $title,
            'body' => $body,
            'audience' => $audience,
            'department_id' => $audience === 'department' ? $departmentId : null,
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
     * Announcements a given employee should see, newest first.
     *
     * @return Collection<int, Announcement>
     */
    public function forEmployee(Employee $employee): Collection
    {
        return Announcement::query()
            ->where(fn ($q) => $q->where('audience', 'all')->orWhere('department_id', $employee->department_id))
            ->where('created_at', '>=', $employee->created_at ?? now()->subYears(10))
            ->latest()->limit(50)->get();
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
