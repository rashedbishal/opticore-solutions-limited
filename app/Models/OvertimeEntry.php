<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Extra hours an employee worked, for information only.
 *
 * @property int $id
 * @property int $employee_id
 * @property Carbon $work_date
 * @property string $hours
 * @property string $note
 */
class OvertimeEntry extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['work_date' => 'date'];
    }
}
