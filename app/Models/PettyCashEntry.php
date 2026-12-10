<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * One movement in the petty cash box. Entries are never edited: a mistake is
 * corrected by an opposite entry, so the history stays honest.
 *
 * @property int $id
 * @property string $kind topup|spend
 * @property string $amount
 * @property Carbon $entry_on
 * @property string $description
 * @property string|null $recorded_by_name
 */
class PettyCashEntry extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['entry_on' => 'date'];
    }

    public static function balance(): string
    {
        $topups = (string) self::query()->where('kind', 'topup')->sum('amount');
        $spent = (string) self::query()->where('kind', 'spend')->sum('amount');

        return (string) BigDecimal::of($topups)->minus($spent)->toScale(2);
    }
}
