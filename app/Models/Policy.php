<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * A company policy every active employee must acknowledge.
 *
 * @property int $id
 * @property string $title
 * @property string $body
 * @property bool $is_active
 */
class Policy extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }
}
