<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * A task one Team Leader offers to another department.
 *
 * @property int $id
 * @property string $project_task_id
 * @property int $to_department_id
 * @property string $reason
 * @property string $requested_by_name
 * @property string $status pending|accepted|refused
 */
class TaskTransfer extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['decided_at' => 'datetime'];
    }
}
