<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $admin_id
 * @property string $title
 * @property string|null $body
 * @property string|null $url
 * @property bool $held_for_digest
 * @property Carbon|null $read_at
 */
class StaffNotice extends Model
{
    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['held_for_digest' => 'boolean', 'read_at' => 'datetime'];
    }
}
