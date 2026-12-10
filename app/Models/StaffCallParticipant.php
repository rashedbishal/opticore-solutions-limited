<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $staff_call_id
 * @property int $employee_id
 * @property Carbon|null $joined_at
 * @property Carbon|null $left_at
 */
class StaffCallParticipant extends Model
{
    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['joined_at' => 'datetime', 'left_at' => 'datetime'];
    }
}
