<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;

/**
 * @property string $id
 * @property string|null $reference
 * @property string $invoice_id
 * @property string $amount
 * @property string $reason
 * @property string $status pending|applied|rejected
 * @property string|null $approval_request_id
 */
class CreditNote extends Model
{
    use Auditable, HasUlids;

    protected $guarded = [];
}
