<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * One step in an employee's salary history.
 *
 * @property int $id
 * @property int $employee_id
 * @property string $gross
 * @property Carbon $effective_from
 * @property string $pay_method bank|cash|both
 */
class Salary extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['effective_from' => 'date'];
    }
}
