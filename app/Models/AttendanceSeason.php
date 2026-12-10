<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Different office hours between two dates, for example during Ramadan.
 *
 * @property int $id
 * @property string $name
 * @property Carbon $from_date
 * @property Carbon $to_date
 * @property string $office_start
 * @property string $office_end
 */
class AttendanceSeason extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['from_date' => 'date', 'to_date' => 'date'];
    }
}
