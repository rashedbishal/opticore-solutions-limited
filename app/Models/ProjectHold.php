<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A pause on a project. Needs a Super Admin's approval to start.
 *
 * @property string $id
 * @property string $project_id
 * @property string $reason
 * @property string $status requested|active|ended|rejected
 * @property Carbon|null $started_on
 * @property Carbon|null $ended_on
 * @property int|null $shifted_days
 * @property int|null $previous_status_id
 */
class ProjectHold extends Model
{
    use Auditable, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['started_on' => 'date', 'ended_on' => 'date'];
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class)->withoutGlobalScopes();
    }
}
