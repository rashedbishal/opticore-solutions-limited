<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $year
 * @property int $department_id
 * @property int $employee_id
 * @property string|null $note
 * @property string $chosen_by_name
 */
class DepartmentYearWinner extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];
}
