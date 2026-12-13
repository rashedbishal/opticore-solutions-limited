<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\ClosedProjectsTakeNothingNew;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A checkpoint on a whole project (no sub-project) or on one sub-project.
 *
 * @property string $id
 * @property string $project_id
 * @property string|null $sub_project_id
 * @property string $name
 * @property Carbon|null $due_on
 * @property Carbon|null $original_due_on
 * @property int|null $owner_employee_id
 * @property bool $client_facing
 * @property string $status open|done
 * @property Carbon|null $completed_at
 */
class ProjectMilestone extends Model
{
    use Auditable, ClosedProjectsTakeNothingNew, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'due_on' => 'date',
            'original_due_on' => 'date',
            'client_facing' => 'boolean',
            'completed_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<SubProject, $this>
     */
    public function subProject(): BelongsTo
    {
        return $this->belongsTo(SubProject::class);
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class)->withoutGlobalScopes();
    }
}
