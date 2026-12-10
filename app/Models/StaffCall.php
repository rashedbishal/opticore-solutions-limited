<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $caller_employee_id
 * @property int $callee_employee_id
 * @property bool $video
 * @property Carbon|null $answered_at
 * @property Carbon|null $ended_at
 */
class StaffCall extends Model
{
    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['video' => 'boolean', 'answered_at' => 'datetime', 'ended_at' => 'datetime'];
    }
}
