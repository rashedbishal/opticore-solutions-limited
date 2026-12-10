<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Money given back to a client on an order.
 *
 * @property int $id
 * @property string $service_order_id
 * @property string $amount
 * @property Carbon $refunded_on
 * @property string $method cash|bank_transfer|online
 * @property string $reason
 */
class OrderRefund extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['refunded_on' => 'date'];
    }
}
