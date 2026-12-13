<?php

namespace App\Support\Projects;

use App\Models\Admin;
use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectMilestone;
use App\Models\ProjectTemplate;
use App\Models\SubProject;
use App\Support\Orders\OrderNotifications;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Milestones on a project or on one sub-project. A manager adds, renames,
 * moves and removes them; only the Team Leader (sub-project) or the Project
 * Manager (whole project) marks one done, never the task percentage. A moved
 * date needs a reason and the first date is always kept.
 */
class Milestones
{
    public function __construct(private readonly Projects $projects) {}

    public function add(Project $project, ?SubProject $sub, string $name, ?string $dueOn, ?int $ownerId, bool $clientFacing): ProjectMilestone
    {
        if ($sub !== null && $sub->project_id !== $project->id) {
            throw ValidationException::withMessages(['sub_project_id' => 'That sub-project belongs to another project.']);
        }

        return ProjectMilestone::create([
            'project_id' => $project->id,
            'sub_project_id' => $sub?->id,
            'name' => $name,
            'due_on' => $dueOn,
            'original_due_on' => $dueOn,
            'owner_employee_id' => $ownerId,
            'client_facing' => $clientFacing,
            'sort_order' => (int) ProjectMilestone::query()->where('project_id', $project->id)->max('sort_order') + 1,
        ])->refresh();
    }

    /**
     * @param  array{name?: string, due_on?: string|null, owner_employee_id?: int|null, client_facing?: bool}  $changes
     */
    public function update(ProjectMilestone $milestone, array $changes, ?string $reason, Admin $by): ProjectMilestone
    {
        $newDue = array_key_exists('due_on', $changes) ? $changes['due_on'] : $milestone->due_on?->toDateString();
        $oldDue = $milestone->due_on?->toDateString();
        $moved = $newDue !== $oldDue;

        if ($moved && $oldDue !== null && ($reason === null || trim($reason) === '')) {
            throw ValidationException::withMessages(['reason' => 'Say why the date is moving.']);
        }

        DB::transaction(function () use ($milestone, $changes, $moved, $oldDue, $newDue, $reason, $by): void {
            $milestone->fill($changes);

            $milestone->save();

            if ($milestone->original_due_on === null && $newDue !== null) {
                $milestone->update(['original_due_on' => $newDue]);
            }

            if ($moved && $oldDue !== null) {
                DB::table('project_milestone_changes')->insert([
                    'project_milestone_id' => $milestone->id,
                    'from_due_on' => $oldDue,
                    'to_due_on' => $newDue,
                    'reason' => (string) $reason,
                    'changed_by_name' => $by->name,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        });

        if ($moved && $oldDue !== null) {
            $this->tellOwner($milestone, "Milestone \"{$milestone->name}\" moved from {$oldDue} to ".($newDue ?? 'no date').". Reason: {$reason}");
        }

        return $milestone;
    }

    /**
     * Swap places with the neighbour above or below within the same project.
     */
    public function move(ProjectMilestone $milestone, bool $up): void
    {
        $query = ProjectMilestone::query()->where('project_id', $milestone->project_id);
        $other = $up
            ? (clone $query)->where('sort_order', '<', $milestone->sort_order)->orderByDesc('sort_order')->first()
            : (clone $query)->where('sort_order', '>', $milestone->sort_order)->orderBy('sort_order')->first();

        if ($other === null) {
            return;
        }

        DB::transaction(function () use ($milestone, $other): void {
            [$a, $b] = [$milestone->sort_order, $other->sort_order];
            $milestone->update(['sort_order' => $b]);
            $other->update(['sort_order' => $a]);
        });
    }

    /**
     * Sub-project milestone: that department's Team Leader (or a Super Admin).
     * Whole-project milestone: the Project Manager (or a Super Admin).
     */
    public function mayComplete(ProjectMilestone $milestone, Admin $admin): bool
    {
        if ($admin->is_super_admin || $admin->full_access) {
            return true;
        }

        if ($milestone->sub_project_id !== null) {
            $sub = $milestone->subProject;

            return $sub !== null && $this->projects->mayDecide($sub, $admin);
        }

        $pm = Project::withoutGlobalScopes()->whereKey($milestone->project_id)->value('pm_employee_id');

        return $pm !== null && Employee::query()->where('admin_id', $admin->getKey())->whereKey($pm)->exists();
    }

    public function complete(ProjectMilestone $milestone, bool $done, Admin $by): ProjectMilestone
    {
        if (! $this->mayComplete($milestone, $by)) {
            throw ValidationException::withMessages(['milestone' => $milestone->sub_project_id !== null
                ? "Only this department's Team Leader can mark this done."
                : 'Only the Project Manager can mark this done.']);
        }

        $milestone->update($done
            ? ['status' => 'done', 'completed_at' => now(), 'completed_by_name' => $by->name]
            : ['status' => 'open', 'completed_at' => null, 'completed_by_name' => null]);

        return $milestone;
    }

    /**
     * Later dates after a hold ended: every unfinished milestone moves by the days it lasted.
     */
    public function shiftAll(string $projectId, int $days): void
    {
        if ($days <= 0) {
            return;
        }

        DB::table('project_milestones')->where('project_id', $projectId)->where('status', 'open')->whereNotNull('due_on')
            ->update(['due_on' => DB::raw("due_on + interval '{$days} days'"), 'updated_at' => now()]);
    }

    /**
     * Copy a template's milestones onto a sub-project made from it.
     */
    public function fromTemplate(Project $project, SubProject $sub, ProjectTemplate $template): void
    {
        foreach ($template->milestones as $row) {
            $this->add($project, $sub, $row->name, $row->due_offset_days === null ? null : now()->addDays($row->due_offset_days)->toDateString(), null, $row->client_facing);
        }
    }

    private function tellOwner(ProjectMilestone $milestone, string $line): void
    {
        $adminId = $milestone->owner_employee_id === null ? null : Employee::query()->whereKey($milestone->owner_employee_id)->value('admin_id');
        $admin = $adminId === null ? null : Admin::query()->whereNull('disabled_at')->find($adminId);

        if ($admin !== null) {
            app(OrderNotifications::class)->toStaff($admin, "Milestone date changed: {$milestone->name}", 'A milestone date changed', [$line], 'Open the project', route('admin.projects.show', $milestone->project_id));
        }
    }
}
