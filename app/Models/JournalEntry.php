<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $reference
 * @property Carbon $entry_on
 * @property string $description
 * @property string|null $source_key
 * @property int|null $reverses_id
 * @property string|null $created_by_name
 */
class JournalEntry extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['entry_on' => 'date'];
    }

    /**
     * @return HasMany<JournalLine, $this>
     */
    public function lines(): HasMany
    {
        return $this->hasMany(JournalLine::class);
    }
}
