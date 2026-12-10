<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $employee_id
 * @property string $period
 * @property int $marker_employee_id
 * @property int $weight
 * @property string|null $score
 */
class EvaluationParticipant extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];
}
