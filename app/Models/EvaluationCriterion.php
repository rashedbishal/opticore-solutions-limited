<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int|null $department_id
 * @property string $name
 * @property int $weight
 * @property bool $is_active
 */
class EvaluationCriterion extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $table = 'evaluation_criteria';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }
}
