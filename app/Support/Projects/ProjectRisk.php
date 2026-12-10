<?php

namespace App\Support\Projects;

use App\Models\Invoice;
use App\Models\Project;
use App\Support\Finance\Budgets;
use Illuminate\Support\Facades\DB;

/**
 * A rule-based risk score for a project (AI-13), with the reasons in words.
 */
class ProjectRisk
{
    public function __construct(private readonly Budgets $budgets) {}

    /**
     * @return array{score: int, level: string, reasons: array<int, string>}
     */
    public function for(Project $project): array
    {
        $score = 0;
        $reasons = [];
        $today = now()->toDateString();
        $tasks = DB::table('project_tasks')
            ->join('sub_projects', 'sub_projects.id', '=', 'project_tasks.sub_project_id')
            ->join('project_statuses', 'project_statuses.id', '=', 'project_tasks.status_id')
            ->where('sub_projects.project_id', $project->id)->where('project_statuses.is_finished', false);

        $late = (clone $tasks)->where('project_tasks.due_on', '<', $today)->count();

        if ($late > 0) {
            $score += min(40, $late * 10);
            $reasons[] = "{$late} late task(s)";
        }

        $flags = DB::table('project_task_flags')->whereNull('resolved_at')->whereIn('project_task_id', (clone $tasks)->select('project_tasks.id'))->count();

        if ($flags > 0) {
            $score += min(15, $flags * 5);
            $reasons[] = "{$flags} unanswered problem(s)";
        }

        if ($project->due_on !== null && $project->delivered_at === null && $project->due_on->toDateString() < $today) {
            $score += 30;
            $reasons[] = 'past its due date';
        }

        if ($this->budgets->summary($project)['over']) {
            $score += 20;
            $reasons[] = 'over budget';
        }

        if (Invoice::withoutGlobalScopes()->where('service_order_id', $project->service_order_id)->whereIn('status', [Invoice::ISSUED, Invoice::PARTIALLY_PAID])->where('due_on', '<', $today)->exists()) {
            $score += 20;
            $reasons[] = 'payment overdue';
        }

        $changes = DB::table('deliverable_versions')->join('deliverables', 'deliverables.id', '=', 'deliverable_versions.deliverable_id')
            ->where('deliverables.project_id', $project->id)->where('deliverable_versions.client_decision', 'changes_requested')->count();

        if ($changes >= 3) {
            $score += 10;
            $reasons[] = "{$changes} change requests from the client";
        }

        $score = min(100, $score);

        return ['score' => $score, 'level' => $score >= 60 ? 'high' : ($score >= 30 ? 'medium' : 'low'), 'reasons' => $reasons];
    }
}
