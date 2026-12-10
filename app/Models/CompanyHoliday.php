<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property Carbon $holiday_on
 * @property string $name
 * @property bool $is_optional
 */
class CompanyHoliday extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['holiday_on' => 'date', 'is_optional' => 'boolean'];
    }

    /**
     * A day the whole company is off (optional holidays do not count).
     */
    public static function closedOn(string $date): ?self
    {
        return self::query()->whereDate('holiday_on', $date)->where('is_optional', false)->first();
    }
}
