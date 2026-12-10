<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $employee_id
 * @property string $kind
 * @property string $subject
 * @property string $details
 * @property Carbon $issued_on
 * @property string $issued_by_name
 * @property Carbon|null $seen_at
 * @property string|null $employee_response
 * @property Carbon|null $withdrawn_at
 * @property string|null $withdrawn_reason
 */
class DisciplinaryRecord extends Model
{
    use Auditable;

    public const KINDS = ['verbal' => 'Verbal warning', 'written' => 'Written warning', 'final' => 'Final warning', 'suspension' => 'Suspension', 'note' => 'Note on file'];

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['issued_on' => 'date', 'seen_at' => 'datetime', 'withdrawn_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class)->withTrashed();
    }

    /**
     * @return array<string, mixed>
     */
    public function toRow(): array
    {
        return [
            'id' => $this->id,
            'kind' => self::KINDS[$this->kind] ?? $this->kind,
            'subject' => $this->subject,
            'details' => $this->details,
            'issued_on' => $this->issued_on->toDateString(),
            'issued_by' => $this->issued_by_name,
            'seen' => $this->seen_at?->toDateString(),
            'response' => $this->employee_response,
            'withdrawn' => $this->withdrawn_at === null ? null : $this->withdrawn_reason,
        ];
    }
}
