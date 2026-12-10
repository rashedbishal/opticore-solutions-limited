<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\ClosedProjectsTakeNothingNew;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * @property string $id
 * @property string $sub_project_id
 * @property string $title
 * @property int $status_id
 * @property string $estimated_hours
 * @property Carbon|null $due_on
 */
class ProjectTask extends Model
{
    use Auditable, ClosedProjectsTakeNothingNew, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['due_on' => 'date'];
    }

    /**
     * @return BelongsTo<SubProject, $this>
     */
    public function subProject(): BelongsTo
    {
        return $this->belongsTo(SubProject::class);
    }

    /**
     * @return BelongsTo<ProjectStatus, $this>
     */
    public function status(): BelongsTo
    {
        return $this->belongsTo(ProjectStatus::class, 'status_id');
    }

    /**
     * Employee ids working on the task.
     *
     * @return array<int, int>
     */
    public function assigneeIds(): array
    {
        return DB::table('project_task_assignees')->where('project_task_id', $this->id)->pluck('employee_id')->map(fn ($id): int => (int) $id)->all();
    }

    public function closureProjectId(): ?string
    {
        return SubProject::query()->whereKey($this->sub_project_id)->value('project_id');
    }
}
