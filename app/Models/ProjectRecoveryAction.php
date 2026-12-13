<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $project_recovery_plan_id
 * @property string $title
 * @property int|null $owner_employee_id
 * @property Carbon|null $due_on
 * @property Carbon|null $done_at
 */
class ProjectRecoveryAction extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['due_on' => 'date', 'done_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<ProjectRecoveryPlan, $this>
     */
    public function plan(): BelongsTo
    {
        return $this->belongsTo(ProjectRecoveryPlan::class, 'project_recovery_plan_id');
    }
}
