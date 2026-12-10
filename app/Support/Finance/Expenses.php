<?php

namespace App\Support\Finance;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\Employee;
use App\Models\Expense;
use App\Support\AgencySettings;
use App\Support\Approvals\ApprovalEngine;
use App\Support\DocumentNumbers;
use Brick\Math\BigDecimal;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

/**
 * Staff expenses: submit, Team Leader approves, then accounts, then paid back.
 * The approval request lives in the main database beside the expense.
 */
class Expenses
{
    public function __construct(private readonly ApprovalEngine $approvals) {}

    public function submit(Employee $employee, int $categoryId, string $amount, string $spentOn, string $description, ?UploadedFile $receipt): Expense
    {
        $limit = AgencySettings::int('finance.receipt_required_over');

        if ($receipt === null && BigDecimal::of($amount)->isGreaterThan($limit)) {
            throw ValidationException::withMessages(['receipt' => "A receipt is needed for amounts over {$limit} BDT."]);
        }

        if (BigDecimal::of($amount)->isLessThanOrEqualTo(0)) {
            throw ValidationException::withMessages(['amount' => 'Enter the amount you spent.']);
        }

        $duplicate = Expense::query()->where('amount', $amount)->whereDate('spent_on', $spentOn)->where('expense_category_id', $categoryId)->first();

        /** @var Expense $expense */
        $expense = DocumentNumbers::create(Expense::class, 'EXP', [
            'employee_id' => $employee->id,
            'employee_name' => $employee->full_name,
            'expense_category_id' => $categoryId,
            'amount' => $amount,
            'spent_on' => $spentOn,
            'description' => $description,
            'receipt_path' => $receipt?->store('expense-receipts', 'local'),
            'status' => 'pending',
            'duplicate_warning' => $duplicate === null ? null : "Looks like {$duplicate->reference}: same amount, day and category ({$duplicate->employee_name}).",
        ]);

        $leader = $employee->isTeamLeader() ? null : $employee->department?->teamLeader?->account;
        $first = $leader !== null && ! $leader->is($employee->account) ? 'admin:'.$leader->getKey() : 'super_admin';
        $approval = $this->approvals->request($expense, 'expense', $employee->account, [$first, 'permission:expenses'], "{$expense->reference}: {$amount} BDT by {$employee->full_name}");
        $expense->update(['approval_request_id' => $approval->id]);

        return $expense;
    }

    public function decide(Expense $expense, bool $approve, ?string $comment, Admin $by): Expense
    {
        $approval = ApprovalRequest::query()->find($expense->approval_request_id);
        $step = $approval?->steps()->where('status', 'pending')->first();

        if ($approval === null || $step === null || ! $this->approvals->canDecide($approval, $step, $by)) {
            throw ValidationException::withMessages(['expense' => 'You cannot decide this expense.']);
        }

        $approve ? $this->approvals->approve($approval, $by, $comment) : $this->approvals->reject($approval, $by, $comment);

        $result = $approval->refresh()->status;
        $result === ApprovalRequest::APPROVED && $expense->update(['status' => 'approved']);
        $result === ApprovalRequest::REJECTED && $expense->update(['status' => 'rejected']);

        return $expense;
    }

    public function mayDecide(Expense $expense, Admin $admin): bool
    {
        $approval = $expense->status === 'pending' ? ApprovalRequest::query()->find($expense->approval_request_id) : null;
        $step = $approval?->steps()->where('status', 'pending')->first();

        return $approval !== null && $step !== null && $this->approvals->canDecide($approval, $step, $admin);
    }

    public function reimburse(Expense $expense): Expense
    {
        if ($expense->status !== 'approved') {
            throw ValidationException::withMessages(['expense' => 'Only an approved expense can be paid back.']);
        }

        $expense->update(['status' => 'reimbursed', 'reimbursed_at' => now()]);

        return $expense;
    }
}
