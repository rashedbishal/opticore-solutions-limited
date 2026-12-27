<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ApprovalStep;
use App\Models\Project;
use App\Models\ProjectRecoveryAction;
use App\Models\ProjectRecoveryPlan;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Projects\RecoveryPlans;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ProjectRecoveryController extends Controller
{
    public function __construct(private readonly RecoveryPlans $plans, private readonly ApprovalEngine $approvals) {}

    public function store(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate([
            'cause' => ['required', 'string', 'max:2000'],
            'new_target_on' => ['nullable', 'date', 'after:today'],
            'extra_cost' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
            'extra_hours' => ['nullable', 'numeric', 'min:0', 'max:100000'],
            'actions' => ['required', 'array', 'min:1', 'max:30'],
            'actions.*.title' => ['required', 'string', 'max:255'],
            'actions.*.owner_employee_id' => ['nullable', 'integer', 'exists:admin.employees,id'],
            'actions.*.due_on' => ['nullable', 'date'],
        ]);

        $this->plans->submit($project, $request->user('admin'), $validated['cause'], $validated['new_target_on'] ?? null, isset($validated['extra_cost']) ? (string) $validated['extra_cost'] : null, isset($validated['extra_hours']) ? (string) $validated['extra_hours'] : null, $validated['actions']);

        return back()->with('success', 'Recovery plan sent for approval.');
    }

    public function decide(Request $request, ProjectRecoveryPlan $plan): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'comment' => ['nullable', 'string', 'max:255']]);
        $approval = $this->plans->approvalFor($plan);
        $step = $approval?->steps()->where('status', ApprovalStep::PENDING)->first();
        $admin = $request->user('admin');

        abort_unless($approval !== null && $step !== null && $this->approvals->canDecide($approval, $step, $admin), 403);

        $validated['approve']
            ? $this->approvals->approve($approval, $admin, $validated['comment'] ?? null)
            : $this->approvals->reject($approval, $admin, $validated['comment'] ?? null);

        $this->plans->sync($plan);

        return back()->with('success', $validated['approve'] ? 'Recovery plan approved. The Project Manager can now apply the new date.' : 'Recovery plan rejected.');
    }

    public function apply(Request $request, ProjectRecoveryPlan $plan): RedirectResponse
    {
        $this->plans->apply($plan, $request->user('admin'));

        return back()->with('success', 'Applied. The date change is in the project history.');
    }

    public function tick(Request $request, ProjectRecoveryAction $action): RedirectResponse
    {
        $validated = $request->validate(['done' => ['required', 'boolean']]);

        $this->plans->tick($action, (bool) $validated['done'], $request->user('admin'));

        return back();
    }
}
