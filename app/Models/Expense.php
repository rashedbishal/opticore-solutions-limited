<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use App\Models\Concerns\ClosedProjectsTakeNothingNew;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * An out-of-pocket cost an employee wants back.
 *
 * @property string $id
 * @property string $reference
 * @property int $employee_id
 * @property string|null $project_id
 * @property string $employee_name
 * @property int $expense_category_id
 * @property string $amount
 * @property Carbon $spent_on
 * @property string $description
 * @property string|null $receipt_path
 * @property string $status pending|approved|rejected|reimbursed
 * @property string|null $duplicate_warning
 * @property string|null $approval_request_id
 */
class Expense extends Model
{
    use Auditable, ClosedProjectsTakeNothingNew, HasUlids;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['spent_on' => 'date', 'reimbursed_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<ExpenseCategory, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(ExpenseCategory::class, 'expense_category_id');
    }
}
