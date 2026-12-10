<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $vendor_bill_id
 * @property string $amount
 * @property string $method
 */
class VendorPayment extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['paid_on' => 'date'];
    }
}
