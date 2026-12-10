<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToCompany;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * One invoice of a service order's payment schedule.
 *
 * @property string $id
 * @property string|null $reference Set when issued.
 * @property string $company_id
 * @property string $service_order_id
 * @property int $position
 * @property string $label
 * @property string $currency
 * @property string $amount
 * @property string $vat_amount
 * @property string $paid_amount
 * @property string $tax_withheld_amount
 * @property string|null $credited_amount
 * @property Carbon|null $disputed_at
 * @property string|null $disputed_reason
 * @property string $status draft|issued|partially_paid|paid|void
 * @property Carbon|null $due_on
 * @property Carbon|null $issued_at
 * @property Carbon|null $paid_at
 */
class Invoice extends Model
{
    use Auditable, BelongsToCompany, HasUlids, SoftDeletes;

    public const DRAFT = 'draft';

    public const ISSUED = 'issued';

    public const PARTIALLY_PAID = 'partially_paid';

    public const PAID = 'paid';

    public const VOID = 'void';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'due_on' => 'date',
            'issued_at' => 'datetime',
            'paid_at' => 'datetime',
            'disputed_at' => 'datetime',
        ];
    }

    /**
     * What is still owed: the amount, less money received, tax the client withheld and credit notes.
     */
    public function outstanding(): string
    {
        return (string) BigDecimal::of($this->amount)
            ->minus($this->paid_amount)
            ->minus($this->tax_withheld_amount)
            ->minus($this->credited_amount ?? '0')
            ->toScale(2);
    }

    /**
     * @return BelongsTo<ServiceOrder, $this>
     */
    public function serviceOrder(): BelongsTo
    {
        return $this->belongsTo(ServiceOrder::class)->withoutGlobalScopes();
    }

    /**
     * @return BelongsTo<Company, $this>
     */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class)->withTrashed();
    }

    /**
     * @return HasMany<InvoicePayment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(InvoicePayment::class)->oldest('received_on');
    }
}
