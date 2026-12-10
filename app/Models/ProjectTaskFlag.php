<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $project_task_id
 * @property int $employee_id
 * @property string $employee_name
 * @property string $reason
 * @property string|null $resolution
 * @property Carbon|null $resolved_at
 */
class ProjectTaskFlag extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['resolved_at' => 'datetime'];
    }
}
