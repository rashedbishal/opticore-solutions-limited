<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $payroll_run_id
 * @property int $employee_id
 * @property string $label
 * @property string $amount
 */
class PayrollAdjustment extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];
}
