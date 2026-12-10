<?php

namespace App\Support\Finance;

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\Expense;
use App\Models\Project;
use App\Models\ProjectBudgetRequest;
use App\Models\VendorBill;
use App\Support\Approvals\ApprovalEngine;
use Brick\Math\BigDecimal;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * A project's budget against what has been spent directly on it: approved
 * staff expenses and vendor bills. Salaries are not counted (FIN-07).
 */
class Budgets
{
    public function __construct(private readonly ApprovalEngine $approvals) {}

    /**
     * @return array{budget: string|null, spent: string, over: bool}
     */
    public function summary(Project $project): array
    {
        $spent = BigDecimal::of((string) Expense::query()->where('project_id', $project->id)->whereIn('status', ['approved', 'reimbursed'])->sum('amount'))
            ->plus((string) VendorBill::query()->where('project_id', $project->id)->where('status', '!=', 'void')->sum('amount'))
            ->toScale(2);

        return [
            'budget' => $project->budget,
            'spent' => (string) $spent,
            'over' => $project->budget !== null && $spent->isGreaterThan($project->budget),
        ];
    }

    /**
     * The first budget is set directly; after that it only grows by approval.
     */
    public function setBudget(Project $project, string $amount): void
    {
        if ($project->budget !== null) {
            throw ValidationException::withMessages(['budget' => 'The budget is already set. Ask for extra budget instead.']);
        }

        $project->update(['budget' => $amount]);
    }

    public function requestExtra(Project $project, string $extra, string $reason, Admin $by): ProjectBudgetRequest
    {
        if ($project->budget === null) {
            throw ValidationException::withMessages(['extra' => 'Set the budget first.']);
        }

        if (ProjectBudgetRequest::query()->where('project_id', $project->id)->where('status', 'pending')->exists()) {
            throw ValidationException::withMessages(['extra' => 'A request for extra budget is already waiting.']);
        }

        return DB::transaction(function () use ($project, $extra, $reason, $by): ProjectBudgetRequest {
            $request = ProjectBudgetRequest::create(['project_id' => $project->id, 'extra' => $extra, 'reason' => $reason, 'status' => 'pending', 'requested_by_name' => $by->name]);
            $approval = $this->approvals->request($request, 'project_budget', $by, ['super_admin'], "{$project->reference}: {$extra} BDT more. {$reason}");
            $request->update(['approval_request_id' => $approval->id]);

            return $request;
        });
    }

    public function mayDecide(ProjectBudgetRequest $request, Admin $admin): bool
    {
        $approval = $request->status === 'pending' ? ApprovalRequest::query()->find($request->approval_request_id) : null;
        $step = $approval?->steps()->where('status', 'pending')->first();

        return $approval !== null && $step !== null && $this->approvals->canDecide($approval, $step, $admin);
    }

    public function decide(ProjectBudgetRequest $request, bool $approve, Admin $by): void
    {
        if (! $this->mayDecide($request, $by)) {
            throw ValidationException::withMessages(['extra' => 'You cannot decide this request.']);
        }

        DB::transaction(function () use ($request, $approve, $by): void {
            $approval = ApprovalRequest::query()->findOrFail($request->approval_request_id);
            $approve ? $this->approvals->approve($approval, $by) : $this->approvals->reject($approval, $by);
            $result = $approval->refresh()->status;

            if ($result === ApprovalRequest::APPROVED) {
                $project = Project::withoutGlobalScopes()->lockForUpdate()->findOrFail($request->project_id);
                $project->update(['budget' => (string) BigDecimal::of($project->budget)->plus($request->extra)->toScale(2)]);
                $request->update(['status' => 'approved']);
            } elseif ($result === ApprovalRequest::REJECTED) {
                $request->update(['status' => 'rejected']);
            }
        });
    }
}
