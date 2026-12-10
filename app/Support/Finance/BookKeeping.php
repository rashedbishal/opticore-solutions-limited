<?php

namespace App\Support\Finance;

use App\Models\Expense;
use App\Models\Invoice;
use App\Models\InvoicePayment;
use App\Models\JournalEntry;
use App\Models\OrderRefund;
use App\Models\PayrollRun;
use App\Models\PettyCashEntry;
use App\Models\SalaryAdvance;
use App\Models\ServiceOrder;
use App\Models\VendorBill;
use App\Models\VendorPayment;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;

/**
 * Posts into the books everything recorded elsewhere that is not there yet.
 * Each source has its own key, so running this twice changes nothing. Income
 * counts when the money is received (FIN-06). Only BDT invoice payments are
 * posted; anything in another currency is entered by hand.
 */
class BookKeeping
{
    public function __construct(private readonly Ledger $ledger) {}

    /**
     * @return array{posted: int, skipped_foreign: int}
     */
    public function sync(): array
    {
        $before = JournalEntry::query()->count();
        $foreign = $this->invoicePayments();
        $this->expenses();
        $this->refunds();
        $this->vendors();
        $this->pettyCash();
        $this->advances();
        $this->payroll();

        return ['posted' => JournalEntry::query()->count() - $before, 'skipped_foreign' => $foreign];
    }

    private function invoicePayments(): int
    {
        $foreign = 0;

        foreach (InvoicePayment::withoutGlobalScopes()->orderBy('received_on')->get() as $payment) {
            $invoice = Invoice::withoutGlobalScopes()->find($payment->invoice_id);

            if ($invoice === null) {
                continue;
            }

            $rate = $invoice->currency === 'BDT' ? BigDecimal::one() : BigDecimal::of((string) ($invoice->getAttribute('exchange_rate') ?? '0'));

            // No rate was entered (an invoice from before rates existed): it is entered by hand.
            if ($rate->isLessThanOrEqualTo(0)) {
                $foreign++;

                continue;
            }

            $bdt = fn (string $amount): string => (string) BigDecimal::of($amount)->multipliedBy($rate)->toScale(2, RoundingMode::HalfUp);
            $cash = BigDecimal::of($bdt($payment->amount));
            $held = BigDecimal::of($bdt($payment->tax_withheld));
            $total = $cash->plus($held);
            $vat = BigDecimal::of($invoice->amount)->isZero() ? BigDecimal::zero() : $total->multipliedBy($invoice->vat_amount)->dividedBy($invoice->amount, 2, RoundingMode::HalfUp);

            $this->ledger->post($payment->received_on, "Payment {$payment->receipt_reference} for {$invoice->reference}".($invoice->currency === 'BDT' ? '' : " ({$payment->amount} {$invoice->currency} at {$rate})"), [
                ['account' => $payment->method === 'cash' ? 'cash' : 'bank', 'debit' => (string) $cash],
                ['account' => 'tax_withheld', 'debit' => (string) $held],
                ['account' => 'vat', 'credit' => (string) $vat],
                ['account' => 'income', 'credit' => (string) $total->minus($vat)],
            ], "invoice-payment:{$payment->id}");
        }

        return $foreign;
    }

    /**
     * A refund takes income back. VAT on it is left for the accountant to adjust.
     */
    private function refunds(): void
    {
        foreach (OrderRefund::query()->get() as $refund) {
            $currency = ServiceOrder::withoutGlobalScopes()->whereKey($refund->service_order_id)->value('currency');
            // A foreign refund is taken back at the rate the order's money came in at.
            $rate = $currency === 'BDT' ? '1' : Invoice::withoutGlobalScopes()->where('service_order_id', $refund->service_order_id)->whereNotNull('exchange_rate')->orderByDesc('issued_at')->value('exchange_rate');

            if ($rate === null) {
                continue;
            }

            $amount = (string) BigDecimal::of($refund->amount)->multipliedBy($rate)->toScale(2, RoundingMode::HalfUp);

            $this->ledger->post($refund->refunded_on, "Refund: {$refund->reason}".($currency === 'BDT' ? '' : " ({$refund->amount} {$currency} at {$rate})"), [
                ['account' => 'income', 'debit' => $amount],
                ['account' => $refund->method === 'cash' ? 'cash' : 'bank', 'credit' => $amount],
            ], "refund:{$refund->id}");
        }
    }

    private function expenses(): void
    {
        foreach (Expense::query()->where('status', 'reimbursed')->get() as $expense) {
            $this->ledger->post($expense->reimbursed_at, "{$expense->reference} {$expense->employee_name}: {$expense->description}", [
                ['account' => 'staff_expenses', 'debit' => $expense->amount],
                ['account' => 'cash', 'credit' => $expense->amount],
            ], "expense:{$expense->id}");
        }
    }

    private function vendors(): void
    {
        foreach (VendorBill::query()->with('vendor')->get() as $bill) {
            $key = "vendor-bill:{$bill->id}";

            if ($bill->status !== 'void') {
                $this->ledger->post($bill->issued_on, "Bill from {$bill->vendor->name}: {$bill->description}", [
                    ['account' => 'purchases', 'debit' => $bill->amount],
                    ['account' => 'payable', 'credit' => $bill->amount],
                ], $key);

                continue;
            }

            // A bill cancelled after it was booked is reversed.
            $entry = JournalEntry::query()->with('lines')->where('source_key', $key)->first();

            if ($entry !== null && ! JournalEntry::query()->where('reverses_id', $entry->id)->exists()) {
                $this->ledger->reverse($entry, null);
            }
        }

        foreach (VendorPayment::query()->get() as $payment) {
            $this->ledger->post($payment->paid_on, "Paid vendor bill ({$payment->method})", [
                ['account' => 'payable', 'debit' => $payment->amount],
                ['account' => $payment->method === 'cash' ? 'cash' : 'bank', 'credit' => $payment->amount],
            ], "vendor-payment:{$payment->id}");
        }
    }

    private function pettyCash(): void
    {
        foreach (PettyCashEntry::query()->get() as $row) {
            [$debit, $credit] = $row->kind === 'topup' ? ['petty_cash', 'cash'] : ['petty_spend', 'petty_cash'];

            $this->ledger->post($row->entry_on, "Petty cash: {$row->description}", [
                ['account' => $debit, 'debit' => $row->amount],
                ['account' => $credit, 'credit' => $row->amount],
            ], "petty:{$row->id}");
        }
    }

    private function advances(): void
    {
        foreach (SalaryAdvance::query()->get() as $advance) {
            $this->ledger->post($advance->created_at, 'Salary advance', [
                ['account' => 'staff_advances', 'debit' => $advance->amount],
                ['account' => 'cash', 'credit' => $advance->amount],
            ], "advance:{$advance->id}");
        }
    }

    /**
     * One entry per paid month, with a salary line per department (FIN-02). A
     * month that was reopened is reversed, and posted again once paid again.
     */
    private function payroll(): void
    {
        $current = [];

        foreach (PayrollRun::query()->where('status', 'paid')->get() as $run) {
            $key = "payroll:{$run->id}:{$run->paid_at->getTimestamp()}";
            $current[] = $key;

            $departments = [];
            $bank = BigDecimal::zero();
            $cash = BigDecimal::zero();
            $advances = BigDecimal::zero();

            foreach ($run->payslips()->with('employee.department')->get() as $slip) {
                $repaid = BigDecimal::zero();

                foreach ($slip->lines as $line) {
                    $repaid = isset($line['advance_id']) ? $repaid->plus(ltrim($line['amount'], '-')) : $repaid;
                }

                $name = $slip->employee->department->name;
                $departments[$name] = ($departments[$name] ?? BigDecimal::zero())->plus($slip->net)->plus($repaid);
                $advances = $advances->plus($repaid);
                $slip->pay_method === 'cash' ? $cash = $cash->plus($slip->net) : $bank = $bank->plus($slip->net);
            }

            if ($departments === []) {
                continue;
            }

            $lines = [];

            foreach ($departments as $name => $amount) {
                $lines[] = ['account' => 'salaries', 'debit' => (string) $amount, 'memo' => $name];
            }

            $lines[] = ['account' => 'bank', 'credit' => (string) $bank];
            $lines[] = ['account' => 'cash', 'credit' => (string) $cash];
            $lines[] = ['account' => 'staff_advances', 'credit' => (string) $advances];

            if ($bank->plus($cash)->plus($advances)->isPositive()) {
                $this->ledger->post($run->paid_at, "Payroll {$run->period}", $lines, $key);
            }
        }

        JournalEntry::query()->with('lines')->where('source_key', 'like', 'payroll:%')->whereNotIn('source_key', $current)
            ->whereNotIn('id', JournalEntry::query()->whereNotNull('reverses_id')->select('reverses_id'))->get()
            ->each(fn (JournalEntry $entry) => $this->ledger->reverse($entry, null));
    }
}
