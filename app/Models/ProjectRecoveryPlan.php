<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $project_id
 * @property string $cause
 * @property Carbon|null $new_target_on
 * @property string|null $extra_cost
 * @property string|null $extra_hours
 * @property string $status pending|approved|rejected|applied
 * @property string $written_by_name
 */
class ProjectRecoveryPlan extends Model
{
    use Auditable, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['new_target_on' => 'date', 'applied_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class)->withoutGlobalScopes();
    }

    /**
     * @return HasMany<ProjectRecoveryAction, $this>
     */
    public function actions(): HasMany
    {
        return $this->hasMany(ProjectRecoveryAction::class)->orderBy('id');
    }
}
