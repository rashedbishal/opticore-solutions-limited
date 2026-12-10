<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * One month's payroll.
 *
 * @property int $id
 * @property string $period
 * @property string $status draft|approved|paid
 * @property string|null $approval_request_id
 * @property string|null $reopen_approval_request_id
 * @property Carbon|null $paid_at
 */
class PayrollRun extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['paid_at' => 'datetime'];
    }

    /**
     * @return HasMany<Payslip, $this>
     */
    public function payslips(): HasMany
    {
        return $this->hasMany(Payslip::class)->with('employee');
    }
}
