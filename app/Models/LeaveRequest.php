<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $employee_id
 * @property int $leave_type_id
 * @property Carbon $from_date
 * @property Carbon $to_date
 * @property string $days
 * @property bool $half_day
 * @property string|null $reason
 * @property string $status pending|approved|rejected|cancelled|cancel_requested
 * @property string|null $approval_request_id
 * @property string|null $cancel_approval_request_id
 */
class LeaveRequest extends Model
{
    use Auditable;

    /** Statuses that use up the employee's allowance. */
    public const COUNTED = ['pending', 'approved', 'cancel_requested'];

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['from_date' => 'date', 'to_date' => 'date', 'half_day' => 'boolean'];
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class)->withTrashed();
    }

    /**
     * @return BelongsTo<LeaveType, $this>
     */
    public function type(): BelongsTo
    {
        return $this->belongsTo(LeaveType::class, 'leave_type_id');
    }
}
