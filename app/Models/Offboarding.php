<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * An employee leaving the company, from notice to the last day.
 *
 * @property int $id
 * @property int $employee_id
 * @property string $type resignation|termination|contract_end|other
 * @property Carbon $notice_given_on
 * @property Carbon $last_working_day
 * @property string $status open|completed|cancelled
 */
class Offboarding extends Model
{
    use Auditable;

    public const TYPES = ['resignation', 'termination', 'contract_end', 'other'];

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['notice_given_on' => 'date', 'last_working_day' => 'date', 'completed_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class)->withTrashed();
    }

    /**
     * @return HasMany<OffboardingItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(OffboardingItem::class)->orderBy('sort_order')->orderBy('id');
    }

    public function isOpen(): bool
    {
        return $this->status === 'open';
    }
}
