<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * A step copied onto every leaving employee's checklist. Set by HR.
 *
 * @property int $id
 * @property string $title
 * @property bool $is_active
 */
class OffboardingTemplate extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }
}
