<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * The business order created when a client approves a quotation. Payments stay
 * in the existing Order / Transaction records (Tier 0 ARC-16 A).
 *
 * @property string $id
 * @property string $reference
 * @property string $quotation_id
 * @property string $currency
 * @property string $total
 * @property array<int, array{label: string, percent: int|float}> $payment_terms
 * @property string $status
 * @property Carbon|null $cancelled_at
 * @property string|null $cancellation_reason
 */
class ServiceOrder extends Model
{
    use Auditable, BelongsToCompany, HasUlids, SoftDeletes;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['payment_terms' => 'array', 'cancelled_at' => 'datetime'];
    }

    /**
     * @return HasMany<Invoice, $this>
     */
    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class)->orderBy('position');
    }

    /**
     * @return BelongsTo<Quotation, $this>
     */
    public function quotation(): BelongsTo
    {
        return $this->belongsTo(Quotation::class)->withoutGlobalScopes();
    }
}
