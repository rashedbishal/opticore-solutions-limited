<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Money received against an invoice, recorded by accounts.
 *
 * @property string $id
 * @property string $receipt_reference
 * @property string $method cash|bank_transfer|online
 * @property string $amount
 * @property string $tax_withheld
 * @property Carbon $received_on
 */
class InvoicePayment extends Model
{
    use Auditable, BelongsToCompany, HasUlids;

    public const METHODS = ['cash', 'bank_transfer', 'online'];

    protected $guarded = [];

    protected function casts(): array
    {
        return ['received_on' => 'date'];
    }

    /**
     * @return BelongsTo<Invoice, $this>
     */
    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class)->withoutGlobalScopes();
    }
}
