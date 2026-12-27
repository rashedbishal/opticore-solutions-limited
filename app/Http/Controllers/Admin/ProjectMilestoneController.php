<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectMilestone;
use App\Support\Projects\Milestones;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ProjectMilestoneController extends Controller
{
    public function __construct(private readonly Milestones $milestones) {}

    public function store(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'sub_project_id' => ['nullable', 'string'],
            'due_on' => ['nullable', 'date'],
            'owner_employee_id' => ['nullable', 'integer', 'exists:admin.employees,id'],
            'client_facing' => ['boolean'],
        ]);
        $sub = isset($validated['sub_project_id']) ? $project->subProjects()->findOrFail($validated['sub_project_id']) : null;

        $this->milestones->add($project, $sub, $validated['name'], $validated['due_on'] ?? null, $validated['owner_employee_id'] ?? null, (bool) ($validated['client_facing'] ?? false));

        return back()->with('success', 'Milestone added.');
    }

    public function update(Request $request, ProjectMilestone $milestone): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'due_on' => ['sometimes', 'nullable', 'date'],
            'owner_employee_id' => ['sometimes', 'nullable', 'integer', 'exists:admin.employees,id'],
            'client_facing' => ['sometimes', 'boolean'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);
        $reason = $validated['reason'] ?? null;
        unset($validated['reason']);

        $this->milestones->update($milestone, $validated, $reason, $request->user('admin'));

        return back()->with('success', 'Milestone saved.');
    }

    public function complete(Request $request, ProjectMilestone $milestone): RedirectResponse
    {
        $validated = $request->validate(['done' => ['required', 'boolean']]);

        $this->milestones->complete($milestone, (bool) $validated['done'], $request->user('admin'));

        return back()->with('success', $validated['done'] ? 'Milestone marked done.' : 'Milestone reopened.');
    }

    public function move(Request $request, ProjectMilestone $milestone): RedirectResponse
    {
        $validated = $request->validate(['up' => ['required', 'boolean']]);

        $this->milestones->move($milestone, (bool) $validated['up']);

        return back();
    }

    public function destroy(ProjectMilestone $milestone): RedirectResponse
    {
        $milestone->delete();

        return back()->with('success', 'Milestone removed.');
    }
}
