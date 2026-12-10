<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $deliverable_id
 * @property int $version
 * @property string $file_path
 * @property string $original_name
 * @property string $review pending|approved|rejected
 * @property Carbon|null $released_at
 * @property string|null $client_decision approved|changes_requested
 */
class DeliverableVersion extends Model
{
    use Auditable, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['released_at' => 'datetime', 'reviewed_at' => 'datetime', 'client_decided_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Deliverable, $this>
     */
    public function deliverable(): BelongsTo
    {
        return $this->belongsTo(Deliverable::class);
    }
}
