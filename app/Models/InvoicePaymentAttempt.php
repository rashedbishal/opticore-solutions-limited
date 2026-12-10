<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One try at paying an invoice through SSLCommerz.
 *
 * @property string $id
 * @property string $tran_id
 * @property string $invoice_id
 * @property string $amount
 * @property string $currency
 * @property string $status started|paid|failed|cancelled|needs_review
 */
class InvoicePaymentAttempt extends Model
{
    use HasUlids;

    protected $guarded = [];

    /**
     * @return BelongsTo<Invoice, $this>
     */
    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class)->withoutGlobalScopes();
    }
}
