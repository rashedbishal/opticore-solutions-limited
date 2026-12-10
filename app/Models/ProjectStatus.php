<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * A free-form status. An admin ticks which ones mean "finished".
 *
 * @property int $id
 * @property string $name
 * @property bool $is_finished
 */
class ProjectStatus extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_finished' => 'boolean'];
    }
}
