<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Support\Approvals\ApprovalEngine;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Carbon;

/**
 * One request to approve something. Stored in the same database as its
 * subject; see {@see ApprovalEngine}.
 *
 * @property string $id
 * @property string $type
 * @property string $status pending|approved|rejected|cancelled
 * @property string|null $requester_type admin|user
 * @property int|null $requester_id
 * @property array<string, mixed>|null $payload
 * @property Carbon|null $decided_at
 */
class ApprovalRequest extends Model
{
    use Auditable, HasUlids;

    public const PENDING = 'pending';

    public const APPROVED = 'approved';

    public const REJECTED = 'rejected';

    public const CANCELLED = 'cancelled';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['payload' => 'array', 'decided_at' => 'datetime'];
    }

    /**
     * @return HasMany<ApprovalStep, $this>
     */
    public function steps(): HasMany
    {
        return $this->hasMany(ApprovalStep::class)->orderBy('position');
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function subject(): MorphTo
    {
        return $this->morphTo();
    }

    public function isPending(): bool
    {
        return $this->status === self::PENDING;
    }
}
