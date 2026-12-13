<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\ClosedProjectsTakeNothingNew;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * One department's share of a project. Its Team Leader approves it.
 *
 * @property string $id
 * @property string $project_id
 * @property string $name
 * @property int $department_id
 * @property string $approval pending|approved|rejected
 * @property Carbon|null $decided_at
 */
class SubProject extends Model
{
    use Auditable, ClosedProjectsTakeNothingNew, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['decided_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class)->withoutGlobalScopes();
    }

    /**
     * @return HasMany<ProjectTask, $this>
     */
    public function tasks(): HasMany
    {
        return $this->hasMany(ProjectTask::class)->orderBy('sort_order')->orderBy('created_at');
    }

    public function isApproved(): bool
    {
        return $this->approval === 'approved';
    }

    /**
     * @return HasMany<ProjectMilestone, $this>
     */
    public function milestones(): HasMany
    {
        return $this->hasMany(ProjectMilestone::class)->orderBy('sort_order')->orderBy('created_at');
    }
}
