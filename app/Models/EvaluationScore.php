<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $criterion_name
 * @property int $weight
 * @property string $score
 */
class EvaluationScore extends Model
{
    protected $connection = 'admin';

    protected $guarded = [];
}
