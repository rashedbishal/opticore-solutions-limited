<?php

namespace App\Console\Commands;

use App\Models\Admin;
use App\Models\PayrollRun;
use App\Support\Orders\OrderNotifications;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('payroll:remind')]
#[Description('Remind payroll staff when last month is not paid yet (salaries go out between the 9th and 12th).')]
class RemindPayroll extends Command
{
    public function handle(OrderNotifications $notifications): int
    {
        $period = now('Asia/Dhaka')->subMonthNoOverflow()->format('Y-m');

        if (PayrollRun::query()->where('period', $period)->where('status', 'paid')->exists()) {
            return self::SUCCESS;
        }

        Admin::query()->whereNull('disabled_at')->get()->filter(fn (Admin $a): bool => $a->canAccess('payroll'))
            ->each(fn (Admin $a) => $notifications->toStaff($a, "Payroll for {$period} is not paid yet", 'Salaries are due', ['Salaries are paid between the 9th and the 12th.'], 'Open payroll', url('/admin/payroll')));

        return self::SUCCESS;
    }
}
