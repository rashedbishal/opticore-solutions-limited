<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

class MealSelection extends Model
{
    use Auditable;

    /** Kept out of the history, and a problem writing it never stops the real work. */
    protected bool $auditSoftFail = true;

    protected $connection = 'meal';

    protected $fillable = [
        'date',
        'admin_id',
        'status',
        'is_auto_declined',
        'decided_at',
        'overridden_by_admin_id',
        'overridden_at',
    ];

    protected $casts = [
        'date' => 'date',
        'is_auto_declined' => 'boolean',
        'decided_at' => 'datetime',
        'overridden_at' => 'datetime',
    ];

    public function isAccepted(): bool
    {
        return $this->status === 'accepted';
    }
}
