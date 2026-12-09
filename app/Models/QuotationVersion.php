<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One numbered content snapshot of a quotation. Once sent, price content is
 * never edited: a change makes a new version.
 *
 * @property string $id
 * @property int $version
 * @property string $currency
 * @property array<int, array<string, string>> $lines
 * @property string $subtotal
 * @property string $discount_percent
 * @property string $discount_amount
 * @property string $vat_amount
 * @property string $total
 * @property array<int, array{label: string, percent: int|float}> $payment_terms
 * @property Carbon|null $sent_at
 * @property Carbon|null $valid_until
 */
class QuotationVersion extends Model
{
    use Auditable, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'lines' => 'array',
            'payment_terms' => 'array',
            'prices_include_vat' => 'boolean',
            'sent_at' => 'datetime',
            'valid_until' => 'date',
        ];
    }

    /**
     * @return BelongsTo<Quotation, $this>
     */
    public function quotation(): BelongsTo
    {
        return $this->belongsTo(Quotation::class)->withoutGlobalScopes();
    }

    public function isSent(): bool
    {
        return $this->sent_at !== null;
    }
}
