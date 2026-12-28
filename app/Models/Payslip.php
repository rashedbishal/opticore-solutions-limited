<?php

namespace App\Models;

use App\Models\Concerns\Auditable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $payroll_run_id
 * @property int $employee_id
 * @property string $gross
 * @property string $net
 * @property string $pay_method
 * @property array<int, array{label: string, amount: string, advance_id?: int, paid_before?: bool}> $lines
 */
class Payslip extends Model
{
    use Auditable;

    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['lines' => 'array'];
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class)->withTrashed();
    }

    /**
     * @return BelongsTo<PayrollRun, $this>
     */
    public function run(): BelongsTo
    {
        return $this->belongsTo(PayrollRun::class, 'payroll_run_id');
    }
}
