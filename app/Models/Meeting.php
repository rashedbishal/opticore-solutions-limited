<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property string $id
 * @property string $title
 * @property string|null $agenda
 * @property Carbon $starts_at
 * @property int $duration_minutes
 * @property string|null $location
 * @property string|null $link
 * @property int $organizer_employee_id
 * @property string $organizer_name
 * @property string|null $project_id
 * @property string|null $series_id
 * @property string|null $minutes
 * @property string $status scheduled|cancelled
 */
class Meeting extends Model
{
    use Auditable, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['starts_at' => 'datetime', 'reminded_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class)->withoutGlobalScopes();
    }

    /**
     * @return HasMany<MeetingAttendee, $this>
     */
    public function attendees(): HasMany
    {
        return $this->hasMany(MeetingAttendee::class);
    }

    /**
     * @return HasMany<MeetingAction, $this>
     */
    public function actions(): HasMany
    {
        return $this->hasMany(MeetingAction::class)->orderBy('id');
    }
}
