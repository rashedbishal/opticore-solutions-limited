<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $name
 * @property string $trigger
 * @property int $threshold
 * @property string $notify
 * @property string $status draft|active|paused
 */
class AutomationRule extends Model
{
    use Auditable;

    protected $guarded = [];
}
