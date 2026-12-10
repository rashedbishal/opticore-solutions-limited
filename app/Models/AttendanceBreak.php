<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $attendance_record_id
 * @property Carbon $started_at
 * @property Carbon|null $ended_at
 */
class AttendanceBreak extends Model
{
    public $timestamps = false;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['started_at' => 'datetime', 'ended_at' => 'datetime'];
    }
}
