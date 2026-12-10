<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Something to do that came out of a meeting.
 *
 * @property int $id
 * @property string $meeting_id
 * @property string $title
 * @property int|null $assignee_employee_id
 * @property Carbon|null $due_on
 * @property string|null $project_task_id
 * @property Carbon|null $done_at
 */
class MeetingAction extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['due_on' => 'date', 'done_at' => 'datetime'];
    }
}
