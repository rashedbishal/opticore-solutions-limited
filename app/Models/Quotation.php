<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * A priced offer for an order request. The content lives in numbered
 * {@see QuotationVersion}s; the quotation tracks which one is current.
 *
 * @property string $id
 * @property string $reference
 * @property string $company_id
 * @property string|null $order_request_id
 * @property int $current_version
 * @property string $status draft|pending_approval|sent|approved|rejected|expired
 * @property Carbon|null $renewal_requested_at
 */
class Quotation extends Model
{
    use Auditable, BelongsToCompany, HasUlids, SoftDeletes;

    public const DRAFT = 'draft';

    public const PENDING_APPROVAL = 'pending_approval';

    public const SENT = 'sent';

    public const APPROVED = 'approved';

    public const REJECTED = 'rejected';

    public const EXPIRED = 'expired';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'current_version' => 'integer',
            'renewal_requested_at' => 'datetime',
            'decided_at' => 'datetime',
        ];
    }

    /**
     * @return HasMany<QuotationVersion, $this>
     */
    public function versions(): HasMany
    {
        return $this->hasMany(QuotationVersion::class)->orderBy('version');
    }

    public function currentVersion(): QuotationVersion
    {
        return $this->versions()->where('version', $this->current_version)->firstOrFail();
    }

    /**
     * @return BelongsTo<OrderRequest, $this>
     */
    public function orderRequest(): BelongsTo
    {
        return $this->belongsTo(OrderRequest::class);
    }

    /**
     * @return BelongsTo<Company, $this>
     */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class)->withTrashed();
    }

    /**
     * @return HasOne<ServiceOrder, $this>
     */
    public function serviceOrder(): HasOne
    {
        return $this->hasOne(ServiceOrder::class);
    }
}
