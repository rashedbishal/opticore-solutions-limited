<?php

namespace App\Support\Staff;

use App\Models\Admin;
use App\Models\Employee;
use App\Support\Attendance\AttendanceClock;
use App\Support\Orders\OrderNotifications;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Reminders for HR: contracts ending in 60, 30 and 15 days (HR-11) and
 * probation ending in 15 and 7 days (HR-13). Each goes out once.
 */
class HrReminders
{
    public const CONTRACT_DAYS = [60, 30, 15];

    public const PROBATION_DAYS = [15, 7];

    public function __construct(private readonly OrderNotifications $notifications) {}

    public function run(): int
    {
        $recipients = Admin::query()->whereNull('disabled_at')->with(['roles.permissions', 'permissions'])->get()->filter(fn (Admin $a): bool => $a->canAccess('employees'));
        $sent = 0;

        foreach ([['contract', 'contract_ends_on', self::CONTRACT_DAYS, 'Contract ending'], ['probation', 'probation_ends_on', self::PROBATION_DAYS, 'Probation ending']] as [$kind, $column, $days, $label]) {
            foreach ($days as $ahead) {
                $date = CarbonImmutable::parse(app(AttendanceClock::class)->today())->addDays($ahead)->toDateString();

                Employee::query()->where('status', 'active')->whereDate($column, $date)->get()->each(function (Employee $e) use ($kind, $ahead, $date, $recipients, $label, &$sent): void {
                    $claimed = DB::connection('admin')->table('hr_reminder_log')->insertOrIgnore(['kind' => "{$kind}_{$ahead}", 'employee_id' => $e->id, 'due_on' => $date, 'sent_at' => now()]);

                    if ($claimed !== 1) {
                        return;
                    }

                    foreach ($recipients as $hr) {
                        $this->notifications->toStaff($hr, "{$label}: {$e->full_name} in {$ahead} days", "{$label} soon", ["{$e->full_name} ({$e->employee_code}): {$kind} ends on {$date}, in {$ahead} days."], 'Open the employee', route('admin.employees.edit', $e->id));
                        $sent++;
                    }
                });
            }
        }

        return $sent;
    }
}
