<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * Money advanced to an employee and taken back in monthly instalments.
 *
 * @property int $id
 * @property int $employee_id
 * @property string $amount
 * @property string $installment
 * @property string $remaining
 * @property string $status active|settled|stopped
 */
class SalaryAdvance extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];
}
