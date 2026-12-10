<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * One employee's monthly evaluation.
 *
 * @property int $id
 * @property int $employee_id
 * @property string $period
 * @property string $status draft|submitted|published
 * @property string|null $total_score
 * @property string|null $comment
 * @property Carbon|null $published_at
 */
class Evaluation extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['submitted_at' => 'datetime', 'published_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class)->withTrashed();
    }

    /**
     * @return HasMany<EvaluationScore, $this>
     */
    public function scores(): HasMany
    {
        return $this->hasMany(EvaluationScore::class);
    }

    /**
     * @return HasOne<EvaluationAppeal, $this>
     */
    public function appeal(): HasOne
    {
        return $this->hasOne(EvaluationAppeal::class);
    }
}
