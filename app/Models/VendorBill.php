<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * A bill from a vendor.
 *
 * @property string $id
 * @property int $vendor_id
 * @property string|null $bill_number
 * @property string $description
 * @property string $amount
 * @property string $paid
 * @property Carbon $issued_on
 * @property Carbon|null $due_on
 * @property string $status unpaid|partial|paid|void
 * @property string|null $file_path
 */
class VendorBill extends Model
{
    use Auditable, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['issued_on' => 'date', 'due_on' => 'date'];
    }

    /**
     * @return BelongsTo<Vendor, $this>
     */
    public function vendor(): BelongsTo
    {
        return $this->belongsTo(Vendor::class);
    }

    /**
     * @return HasMany<VendorPayment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(VendorPayment::class);
    }

    public function outstanding(): string
    {
        return (string) BigDecimal::of($this->amount)->minus($this->paid)->toScale(2);
    }
}
