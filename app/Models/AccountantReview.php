<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * One decision of the agency's accountant about one part of the books (FIN-03, FIN-04).
 *
 * @property int $id
 * @property string $item
 * @property string $status approved|changes_requested
 * @property string $reviewer_name
 * @property string|null $reviewer_email
 * @property string|null $notes
 * @property string|null $fingerprint
 * @property int|null $recorded_by_admin_id
 * @property Carbon $reviewed_on
 */
class AccountantReview extends Model
{
    use Auditable;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['reviewed_on' => 'date'];
    }
}
