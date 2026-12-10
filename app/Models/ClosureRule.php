<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int|null $category_id
 * @property array<int, string> $items
 * @property string $authority pm|accounts|super_admin
 */
class ClosureRule extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['items' => 'array'];
    }
}
