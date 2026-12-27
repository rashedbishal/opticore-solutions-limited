<?php

namespace App\Jobs;

use App\Mail\PayslipPdf;
use App\Models\Payslip;
use App\Support\Pdf\PdfPassword;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Mail;
use Spatie\LaravelPdf\Facades\Pdf;

/**
 * Emails one payslip as a locked PDF (PAY-11). Only the id is queued, so no
 * pay figures or passwords sit in the queue.
 */
class SendPayslipPdf implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** Under the Horizon worker's 60 s, so a slow PDF fails cleanly instead of being killed and run twice. */
    public int $timeout = 50;

    public function __construct(public int $payslipId)
    {
        $this->onQueue('low');
    }

    public function handle(PdfPassword $lock): void
    {
        $payslip = Payslip::query()->with(['run', 'employee.account', 'employee.department', 'employee.designation'])->find($this->payslipId);
        $employee = $payslip?->employee;
        $password = $employee?->getAttribute('payslip_password');

        // Reopened, or no password chosen: nothing is sent unlocked.
        if ($payslip === null || $payslip->run->status !== 'paid' || $employee->account === null || blank($password) || ! $lock->available()) {
            return;
        }

        $plain = sys_get_temp_dir().'/payslip-'.bin2hex(random_bytes(12)).'.pdf';
        $locked = "{$plain}.locked";

        try {
            Pdf::view('pdf.payslip', ['payslip' => $payslip, 'employee' => $employee])->format('a4')->save($plain);
            $lock->protect($plain, $locked, (string) $password);

            Mail::to($employee->account->email)->send(new PayslipPdf($payslip->run->period, (string) file_get_contents($locked)));
        } finally {
            @unlink($plain);
            @unlink($locked);
        }
    }
}
