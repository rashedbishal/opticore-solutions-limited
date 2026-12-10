<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * A recurring allowance or deduction on one employee's pay.
 *
 * @property int $id
 * @property int $employee_id
 * @property string $name
 * @property string $kind allowance|deduction
 * @property string $amount
 * @property bool $is_active
 */
class PayItem extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }
}
