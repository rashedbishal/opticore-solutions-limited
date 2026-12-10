<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One step on a leaving employee's checklist.
 *
 * @property int $id
 * @property string $title
 * @property Carbon|null $done_at
 */
class OffboardingItem extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['done_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Offboarding, $this>
     */
    public function offboarding(): BelongsTo
    {
        return $this->belongsTo(Offboarding::class);
    }
}
