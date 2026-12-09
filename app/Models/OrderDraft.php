<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * A client's unfinished order form. Deleted drafts go to the recycle bin first
 * (soft delete), as decided for expiry (Tier 1 CAT-14 B).
 *
 * Not audited: autosave writes it on every change and it is the client's own
 * working copy, not a business record.
 *
 * @property string $id
 * @property string $company_id
 * @property string $service_id
 * @property string $service_form_version_id
 * @property array<string, mixed>|null $answers
 * @property Carbon $last_saved_at
 * @property Carbon $expires_at
 */
class OrderDraft extends Model
{
    use BelongsToCompany, HasUlids, SoftDeletes;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'answers' => 'array',
            'last_saved_at' => 'datetime',
            'expires_at' => 'datetime',
            'reminded_day_23_at' => 'datetime',
            'reminded_day_29_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Service, $this>
     */
    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class)->withTrashed();
    }

    /**
     * @return BelongsTo<ServiceFormVersion, $this>
     */
    public function formVersion(): BelongsTo
    {
        return $this->belongsTo(ServiceFormVersion::class, 'service_form_version_id');
    }
}
