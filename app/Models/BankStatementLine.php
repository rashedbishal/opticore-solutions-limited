<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property Carbon $posted_on
 * @property string $description
 * @property string $amount
 * @property int|null $journal_line_id
 */
class BankStatementLine extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['posted_on' => 'date'];
    }
}
