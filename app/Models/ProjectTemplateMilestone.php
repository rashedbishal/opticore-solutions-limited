<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $position
 * @property string $name
 * @property int|null $due_offset_days
 * @property bool $client_facing
 */
class ProjectTemplateMilestone extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['client_facing' => 'boolean'];
    }
}
