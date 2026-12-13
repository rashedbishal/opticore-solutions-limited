<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A department's recipe for a sub-project.
 *
 * @property int $id
 * @property string $name
 * @property int $department_id
 * @property string|null $service_id
 * @property bool $is_active
 */
class ProjectTemplate extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    /**
     * @return HasMany<ProjectTemplateTask, $this>
     */
    public function tasks(): HasMany
    {
        return $this->hasMany(ProjectTemplateTask::class)->orderBy('position');
    }

    /**
     * @return HasMany<ProjectTemplateMilestone, $this>
     */
    public function milestones(): HasMany
    {
        return $this->hasMany(ProjectTemplateMilestone::class)->orderBy('position');
    }
}
