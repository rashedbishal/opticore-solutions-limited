<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

class MealCancellation extends Model
{
    use Auditable;

    /** Kept out of the history, and a problem writing it never stops the real work. */
    protected bool $auditSoftFail = true;

    protected $connection = 'meal';

    protected $fillable = [
        'date',
        'note',
        'cancelled_by_admin_id',
    ];

    protected $casts = [
        'date' => 'date',
    ];
}
