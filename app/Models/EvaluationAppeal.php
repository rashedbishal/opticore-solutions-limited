<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $evaluation_id
 * @property string $reason
 * @property string $status open|resolved
 * @property string|null $response
 * @property Carbon|null $resolved_at
 */
class EvaluationAppeal extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['resolved_at' => 'datetime'];
    }
}
