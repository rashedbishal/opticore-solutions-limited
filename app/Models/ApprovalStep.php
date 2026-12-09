<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One level of an approval chain. `rule` says who may decide it, for example
 * `super_admin`, `mother_admin`, `permission:expenses` or `admin:12`.
 *
 * @property string $id
 * @property int $position
 * @property string $rule
 * @property string $status waiting|pending|approved|rejected
 * @property int|null $decided_by_id
 * @property bool $is_override
 */
class ApprovalStep extends Model
{
    use Auditable, HasUlids;

    public const WAITING = 'waiting';

    public const PENDING = 'pending';

    public const APPROVED = 'approved';

    public const REJECTED = 'rejected';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_override' => 'boolean', 'decided_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<ApprovalRequest, $this>
     */
    public function request(): BelongsTo
    {
        return $this->belongsTo(ApprovalRequest::class, 'approval_request_id');
    }
}
