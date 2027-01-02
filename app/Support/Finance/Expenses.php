<?php

namespace App\Support\Finance;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\Employee;
use App\Models\Expense;
use App\Models\Project;
use App\Support\AgencySettings;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Audit\AuditLogger;
use App\Support\DocumentNumbers;
use App\Support\Orders\OrderNotifications;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Staff expenses: submit, Team Leader approves, then accounts, then paid back.
 * The approval request lives in the main database beside the expense.
 */
class Expenses
{
    public function __construct(private readonly ApprovalEngine $approvals, private readonly OrderNotifications $notifications) {}

    public function submit(Employee $employee, int $categoryId, string $amount, string $spentOn, string $description, ?UploadedFile $receipt, ?string $projectId = null): Expense
    {
        $limit = AgencySettings::int('finance.receipt_required_over');

        if ($receipt === null && BigDecimal::of($amount)->isGreaterThan($limit)) {
            throw ValidationException::withMessages(['receipt' => "A receipt is needed for amounts over {$limit} BDT."]);
        }

        if (BigDecimal::of($amount)->isLessThanOrEqualTo(0)) {
            throw ValidationException::withMessages(['amount' => 'Enter the amount you spent.']);
        }

        $duplicate = Expense::query()->where('amount', $amount)->whereDate('spent_on', $spentOn)->where('expense_category_id', $categoryId)->first();

        if ($projectId !== null && ! $this->projectsFor($employee)->pluck('id')->contains($projectId)) {
            throw ValidationException::withMessages(['project_id' => 'Pick a project you work on.']);
        }

        /** @var Expense $expense */
        $expense = DocumentNumbers::create(Expense::class, 'EXP', [
            'employee_id' => $employee->id,
            'employee_name' => $employee->full_name,
            'expense_category_id' => $categoryId,
            'project_id' => $projectId,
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
        $this->tellApprovers($expense, $approval, $employee);

        return $expense;
    }

    /**
     * The people who may decide the first step get an email, an entry under Alerts and a phone push.
     * (The subject says "waiting for you", so it is never held for the daily summary.)
     */
    private function tellApprovers(Expense $expense, ApprovalRequest $approval, Employee $employee): void
    {
        $step = $approval->steps->firstWhere('status', 'pending');

        if ($step === null) {
            return;
        }

        foreach ($this->approvals->eligibleApprovers($approval, $step) as $admin) {
            rescue(fn () => $this->notifications->toStaff(
                $admin,
                "Expense claim waiting for you: {$expense->reference}",
                'An expense claim needs your decision',
                ["{$employee->full_name} claimed {$expense->amount} BDT for {$expense->description} ({$expense->spent_on->toDateString()})."],
                'Open',
                url('/staff/expenses'),
            ));
        }
    }

    /**
     * Projects this person manages or has tasks on.
     *
     * @return Collection<int, Project>
     */
    public function projectsFor(Employee $employee): Collection
    {
        $assigned = DB::table('project_task_assignees')
            ->join('project_tasks', 'project_tasks.id', '=', 'project_task_assignees.project_task_id')
            ->join('sub_projects', 'sub_projects.id', '=', 'project_tasks.sub_project_id')
            ->where('project_task_assignees.employee_id', $employee->id)
            ->pluck('sub_projects.project_id');

        return Project::withoutGlobalScopes()->where(fn ($q) => $q->whereIn('id', $assigned)->orWhere('pm_employee_id', $employee->id))->orderBy('reference')->get();
    }

    /**
     * A sentence when approving this claim takes its project over the project's budget, else null.
     */
    public function overBudgetWarning(Expense $expense): ?string
    {
        if ($expense->project_id === null) {
            return null;
        }

        $project = Project::withoutGlobalScopes()->find($expense->project_id);

        if ($project === null || $project->budget === null) {
            return null;
        }

        $spent = BigDecimal::of(app(Budgets::class)->summary($project)['spent']);
        // (a claim that is already approved is in "spent")
        $after = in_array($expense->status, ['approved', 'reimbursed'], true) ? $spent : $spent->plus($expense->amount);

        return $after->isGreaterThan($project->budget)
            ? "Above the project budget: with this claim {$project->reference} would have {$after->toScale(2)} BDT spent against a budget of {$project->budget} BDT."
            : null;
    }

    public function decide(Expense $expense, bool $approve, ?string $comment, Admin $by, bool $aboveBudget = false): Expense
    {
        $approval = ApprovalRequest::query()->find($expense->approval_request_id);
        $step = $approval?->steps()->where('status', 'pending')->first();

        if ($approval === null || $step === null || ! $this->approvals->canDecide($approval, $step, $by)) {
            throw ValidationException::withMessages(['expense' => 'You cannot decide this expense.']);
        }

        // Approving a claim that takes the project over its budget needs one more, deliberate confirmation.
        $warning = $approve ? $this->overBudgetWarning($expense) : null;

        if ($warning !== null && ! $aboveBudget) {
            throw ValidationException::withMessages(['expense' => "{$warning} Tick \"Approve above budget\" to approve it anyway."]);
        }

        $approve ? $this->approvals->approve($approval, $by, $comment) : $this->approvals->reject($approval, $by, $comment);

        if ($warning !== null) {
            app(AuditLogger::class)->record($expense, 'updated', [], ['approved_above_budget' => true], $warning);
        }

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
