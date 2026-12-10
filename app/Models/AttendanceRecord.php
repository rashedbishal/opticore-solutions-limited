<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One employee's working day.
 *
 * @property int $id
 * @property int $employee_id
 * @property Carbon $work_date
 * @property Carbon $started_at
 * @property Carbon|null $ended_at
 * @property string $start_source
 * @property string|null $ended_by
 * @property int $late_minutes
 * @property bool $is_off_day
 */
class AttendanceRecord extends Model
{
    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['work_date' => 'date', 'started_at' => 'datetime', 'ended_at' => 'datetime', 'is_off_day' => 'boolean'];
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class)->withTrashed();
    }
}
