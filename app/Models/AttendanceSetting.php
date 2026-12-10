<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * The single row of attendance rules, set by HR.
 *
 * @property string $office_start
 * @property string $office_end
 * @property int $grace_minutes
 * @property string|null $office_ips
 * @property array<int, int> $weekly_off_days
 */
class AttendanceSetting extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['weekly_off_days' => 'array'];
    }

    public static function current(): self
    {
        return self::query()->first() ?? self::create(['weekly_off_days' => [5]]);
    }
}
