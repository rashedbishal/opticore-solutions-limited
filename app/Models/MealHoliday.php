<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

class MealHoliday extends Model
{
    use Auditable;

    /** Kept out of the history, and a problem writing it never stops the real work. */
    protected bool $auditSoftFail = true;

    protected $connection = 'meal';

    protected $fillable = [
        'start_date',
        'end_date',
        'note',
        'created_by_admin_id',
    ];

    protected $casts = [
        'start_date' => 'date',
        'end_date' => 'date',
    ];

    public function covers(string $date): bool
    {
        return $date >= $this->start_date->toDateString() && $date <= $this->end_date->toDateString();
    }
}
