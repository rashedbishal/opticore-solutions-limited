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
 * @property Carbon $requested_due_on
 * @property string $reason
 * @property string $status pending|approved|rejected
 */
class TaskExtensionRequest extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['requested_due_on' => 'date', 'decided_at' => 'datetime'];
    }
}
