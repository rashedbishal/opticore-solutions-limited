<?php

namespace App\Support\StaffApp;

use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A phone running the staff app that gets alerts for one admin or employee.
 *
 * @property string $id
 * @property int $admin_id
 * @property string $token
 * @property string $platform
 * @property string|null $device_name
 * @property Carbon|null $last_seen_at
 */
class StaffAppDevice extends Model
{
    use HasUlids;

    protected $fillable = ['admin_id', 'token', 'platform', 'device_name', 'last_seen_at'];

    protected function casts(): array
    {
        return [
            'admin_id' => 'integer',
            'last_seen_at' => 'datetime',
        ];
    }
}
