<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\Project;
use App\Support\Finance\ProfitBreakdown;
use App\Support\Finance\Statements;
use Carbon\CarbonImmutable;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Profit by service, client, manager, month and department. Gated by the
 * `accounting` permission key.
 */
class ProfitController extends Controller
{
    public function index(Request $request, ProfitBreakdown $profit, Statements $statements): Response
    {
        $validated = $request->validate(['from' => ['nullable', 'date'], 'to' => ['nullable', 'date']]);
        $to = CarbonImmutable::parse($validated['to'] ?? now()->toDateString());
        $from = isset($validated['from']) ? CarbonImmutable::parse($validated['from']) : $statements->yearStart($to);
        $splits = DB::table('revenue_splits')->get()->groupBy('project_id');

        return Inertia::render('Admin/Accounting/Profit', [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'views' => $profit->for($from->toDateString(), $to->toDateString()),
            'departments' => Department::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'projects' => Project::withoutGlobalScopes()->orderByDesc('reference')->limit(100)->get()->map(fn (Project $p): array => [
                'id' => $p->id,
                'name' => "{$p->reference} {$p->name}",
                'split' => (object) collect($splits->get($p->id) ?? [])->mapWithKeys(fn ($s): array => [(int) $s->department_id => (int) $s->percent])->all(),
            ])->all(),
        ]);
    }

    public function split(Request $request, Project $project): RedirectResponse
    {
        $validated = $request->validate(['split' => ['present', 'array'], 'split.*' => ['nullable', 'integer', 'between:0,100']]);
        $split = array_filter(array_map('intval', $validated['split']));
        $known = Department::query()->whereIn('id', array_keys($split))->count();

        if (array_sum($split) > 100 || $known !== count($split)) {
            throw ValidationException::withMessages(['split' => 'The shares can add up to 100% at most.']);
        }

        DB::transaction(function () use ($project, $split): void {
            DB::table('revenue_splits')->where('project_id', $project->id)->delete();

            foreach ($split as $departmentId => $percent) {
                DB::table('revenue_splits')->insert(['project_id' => $project->id, 'department_id' => $departmentId, 'percent' => $percent]);
            }
        });

        return back()->with('success', 'Split saved.');
    }
}
