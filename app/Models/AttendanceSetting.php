<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/**
 * The single row of attendance rules, set by HR.
 *
 * @property string $office_start
 * @property string $office_end
 * @property int $grace_minutes
 * @property int $break_minutes
 * @property string|null $half_day_after
 * @property int $lates_per_deducted_day
 * @property string $leave_min_unit
 * @property string|null $leave_hour_step
 * @property string $leave_hours_per_day
 * @property string|null $office_ips
 * @property array<int, int> $weekly_off_days
 */
class AttendanceSetting extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected static function booted(): void
    {
        static::saved(fn () => Cache::forget(self::CACHE_KEY));
        static::deleted(fn () => Cache::forget(self::CACHE_KEY));
    }

    protected function casts(): array
    {
        return ['weekly_off_days' => 'array'];
    }

    /**
     * Office hours for a date: a season covering it wins over the usual hours.
     *
     * @return array{start: string, end: string}
     */
    public function hoursOn(string $date): array
    {
        $season = AttendanceSeason::query()->whereDate('from_date', '<=', $date)->whereDate('to_date', '>=', $date)->latest('id')->first();

        return ['start' => $season->office_start ?? $this->office_start, 'end' => $season->office_end ?? $this->office_end];
    }

    private const CACHE_KEY = 'attendance.settings';

    public static function current(): self
    {
        // Read many times in a request (payroll counts it once per person); kept until the row is saved.
        $attributes = Cache::rememberForever(self::CACHE_KEY, fn (): array => (self::query()->first() ?? self::create(['weekly_off_days' => [5]]))->getRawOriginal());

        return (new self)->newFromBuilder($attributes);
    }
}
