<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $department_id
 * @property string $period
 * @property string $score
 * @property int|null $tie_order
 * @property string|null $note
 */
class DepartmentScore extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];
}
