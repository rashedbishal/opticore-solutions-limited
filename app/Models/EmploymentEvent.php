<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * One line on an employee's timeline.
 *
 * @property int $id
 * @property int $employee_id
 * @property Carbon $happened_on
 * @property string $what
 * @property string $detail
 */
class EmploymentEvent extends Model
{
    protected $connection = 'admin';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['happened_on' => 'date'];
    }

    /**
     * Write the timeline line(s) for a newly hired or just changed employee.
     */
    public static function recordFor(Employee $employee): void
    {
        $add = fn (string $what, string $detail, $on) => self::create(['employee_id' => $employee->id, 'happened_on' => $on, 'what' => $what, 'detail' => $detail]);

        if ($employee->wasRecentlyCreated && ! $employee->wasChanged()) {
            $add('joined', 'Joined as '.($employee->designation()->value('name') ?? 'staff').', '.($employee->department()->value('name') ?? ''), $employee->joined_on);

            return;
        }

        $today = now()->toDateString();

        if ($employee->wasChanged('department_id')) {
            $add('department', 'Moved to '.$employee->department()->value('name'), $today);
        }

        if ($employee->wasChanged('designation_id')) {
            $add('designation', 'Now '.$employee->designation()->value('name'), $today);
        }

        if ($employee->wasChanged('employment_type_id')) {
            $add('type', 'Employment type: '.$employee->employmentType()->value('name'), $today);
        }

        if ($employee->wasChanged('reports_to_employee_id')) {
            $manager = $employee->reports_to_employee_id === null ? null : Employee::query()->whereKey($employee->reports_to_employee_id)->value('full_name');
            $add('manager', $manager === null ? 'Reports to nobody now' : 'Now reports to '.$manager, $today);
        }

        if ($employee->wasChanged('status')) {
            $add('status', 'Status: '.$employee->status, $today);
        }
    }
}
