<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\BelongsToCompany;
use App\Support\Invoicing\Restoration;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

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

    protected static function booted(): void
    {
        // Money coming in may lift a non-payment pause. A failure here must not undo the payment.
        static::created(fn (self $payment) => DB::afterCommit(fn () => rescue(
            fn () => app(Restoration::class)->check(Invoice::withoutGlobalScopes()->findOrFail($payment->invoice_id)->service_order_id),
        )));
    }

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
