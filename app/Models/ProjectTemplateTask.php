<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $position
 * @property string $title
 * @property string $estimated_hours
 * @property int|null $due_offset_days
 * @property int|null $default_assignee_employee_id
 * @property int|null $depends_on_position
 * @property bool $auto_assign
 * @property int|null $min_level
 */
class ProjectTemplateTask extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['auto_assign' => 'boolean'];
    }
}
