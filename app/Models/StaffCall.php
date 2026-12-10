<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $caller_employee_id
 * @property int $callee_employee_id
 * @property bool $video
 * @property Carbon|null $answered_at
 * @property Carbon|null $ended_at
 */
class StaffCall extends Model
{
    protected $connection = 'admin';

    protected $guarded = [];

    /**
     * @return HasMany<StaffCallParticipant, $this>
     */
    public function participants(): HasMany
    {
        return $this->hasMany(StaffCallParticipant::class)->orderBy('id');
    }

    protected function casts(): array
    {
        return ['video' => 'boolean', 'answered_at' => 'datetime', 'ended_at' => 'datetime'];
    }
}
