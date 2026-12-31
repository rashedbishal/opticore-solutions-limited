<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Department;
use App\Models\DepartmentYearWinner;
use App\Models\Employee;
use App\Models\Evaluation;
use App\Models\EvaluationAppeal;
use App\Models\EvaluationCriterion;
use App\Models\EvaluationParticipant;
use App\Support\Attendance\AttendanceClock;
use App\Support\Performance\DepartmentRanking;
use App\Support\Performance\Evaluations;
use App\Support\Performance\Measured;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * HR and Super Admins: criteria, scoring, publishing and appeals.
 * Gated by the `evaluations` permission key.
 */
class EvaluationController extends Controller
{
    public function __construct(private readonly Evaluations $evaluations) {}

    public function index(Request $request): Response
    {
        $period = $request->validate(['period' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/']])['period'] ?? now(AttendanceClock::TIMEZONE)->format('Y-m');
        $admin = $request->user('admin');
        $done = Evaluation::query()->with('appeal')->where('period', $period)->get()->keyBy('employee_id');
        $markers = EvaluationParticipant::query()->where('period', $period)->orderBy('id')->get()->groupBy('employee_id');
        $names = Employee::query()->pluck('full_name', 'id');

        return Inertia::render('Admin/Evaluations/Index', [
            'period' => $period,
            'rows' => Employee::query()->where('status', 'active')->with('department')->orderBy('full_name')->get()->map(fn (Employee $e): array => [
                'employee_id' => $e->id,
                'name' => $e->full_name,
                'department' => data_get($e, 'department.name') ?? '—',
                'evaluation_id' => $done->get($e->id)?->id,
                'status' => $done->get($e->id)?->status,
                'score' => $done->get($e->id)?->total_score,
                'appeal' => $done->get($e->id)?->appeal === null ? null : [
                    'id' => $done->get($e->id)->appeal->id,
                    'reason' => $done->get($e->id)->appeal->reason,
                    'status' => $done->get($e->id)->appeal->status,
                    'response' => $done->get($e->id)->appeal->response,
                ],
                'can_score' => $this->evaluations->mayScore($admin, $e),
                'markers' => $markers->get($e->id, collect())->map(fn (EvaluationParticipant $m): array => ['id' => $m->id, 'name' => $names[$m->marker_employee_id] ?? '?', 'weight' => $m->weight, 'score' => $m->score])->values()->all(),
            ])->all(),
            'criteria' => EvaluationCriterion::query()->orderBy('department_id')->orderBy('id')->get(['id', 'department_id', 'name', 'weight', 'is_active', 'source']),
            'sources' => Measured::SOURCES,
            'winners' => [
                'year' => (int) substr($period, 0, 4),
                'rows' => DepartmentYearWinner::query()->where('year', (int) substr($period, 0, 4))->get()->map(fn (DepartmentYearWinner $w): array => ['department_id' => $w->department_id, 'employee_id' => $w->employee_id, 'note' => $w->note, 'by' => $w->chosen_by_name])->all(),
                'people' => Employee::query()->where('status', 'active')->orderBy('full_name')->get(['id', 'full_name as name', 'department_id'])->all(),
                'past' => DepartmentYearWinner::query()->where('year', '<', (int) substr($period, 0, 4))->orderByDesc('year')->limit(60)->get()->map(fn (DepartmentYearWinner $w): string => "{$w->year}: ".($names[$w->employee_id] ?? '?'))->all(),
            ],
            'departments' => Department::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    /**
     * HR picks one winner per department for a year. Anyone in that department
     * can be chosen; there is no automatic proposal.
     */
    public function pickWinner(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'year' => ['required', 'integer', 'between:2020,2100'],
            'department_id' => ['required', 'integer'],
            'employee_id' => ['required', 'integer'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $employee = Employee::query()->inDepartments([$validated['department_id']])->findOrFail($validated['employee_id']);

        DepartmentYearWinner::query()->updateOrCreate(
            ['year' => $validated['year'], 'department_id' => $validated['department_id']],
            ['employee_id' => $employee->id, 'note' => $validated['note'] ?? null, 'chosen_by_name' => $request->user('admin')->name],
        );

        return back()->with('success', 'Winner saved.');
    }

    public function ranking(Request $request, DepartmentRanking $ranking): Response
    {
        $period = $request->validate(['period' => ['nullable', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/']])['period'] ?? now(AttendanceClock::TIMEZONE)->subMonthNoOverflow()->format('Y-m');
        $admin = $request->user('admin');

        return Inertia::render('Admin/Evaluations/Ranking', [
            'period' => $period,
            'rows' => $ranking->for($period),
            'can_settle' => $admin->isMotherAdmin() || $admin->full_access,
        ]);
    }

    public function scoreDepartment(Request $request, DepartmentRanking $ranking): RedirectResponse
    {
        $validated = $request->validate([
            'department_id' => ['required', 'integer', 'exists:admin.departments,id'],
            'period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'score' => ['required', 'numeric', 'between:0,10'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);

        $ranking->score($validated['department_id'], $validated['period'], (string) $validated['score'], $validated['note'] ?? null, $request->user('admin'));

        return back()->with('success', 'Saved.');
    }

    public function settleTie(Request $request, DepartmentRanking $ranking): RedirectResponse
    {
        $validated = $request->validate([
            'department_id' => ['required', 'integer'],
            'period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'order' => ['required', 'integer', 'min:1', 'max:99'],
        ]);

        $ranking->settleTie($validated['department_id'], $validated['period'], $validated['order'], $request->user('admin'));

        return back()->with('success', 'Saved.');
    }

    public function score(Request $request, Employee $employee): Response
    {
        $period = $request->validate(['period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/']])['period'];
        abort_unless($this->evaluations->mayScore($request->user('admin'), $employee), 403);

        return Inertia::render('Admin/Evaluations/Score', ['form' => $this->evaluations->form($employee, $period)]);
    }

    public function save(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate([
            'period' => ['required', 'string'],
            'scores' => ['required', 'array'],
            'comment' => ['nullable', 'string', 'max:2000'],
            'submit' => ['boolean'],
        ]);

        $this->evaluations->save($employee, $validated['period'], $validated['scores'], $validated['comment'] ?? null, (bool) ($validated['submit'] ?? false), $request->user('admin'));

        return redirect()->route('admin.evaluations.index', ['period' => $validated['period']])->with('success', 'Saved.');
    }

    public function addMarker(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate([
            'period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/'],
            'marker_employee_id' => ['required', 'integer', 'exists:admin.employees,id'],
            'weight' => ['required', 'integer', 'between:1,90'],
        ]);

        $this->evaluations->addMarker($employee, $validated['period'], (int) $validated['marker_employee_id'], (int) $validated['weight'], $request->user('admin'));

        return back()->with('success', 'Added. They score from their Evaluations page.');
    }

    public function removeMarker(EvaluationParticipant $participant): RedirectResponse
    {
        $this->evaluations->removeMarker($participant);

        return back()->with('success', 'Removed.');
    }

    public function publish(Evaluation $evaluation): RedirectResponse
    {
        $this->evaluations->publish($evaluation);

        return back()->with('success', 'Published. The employee can now see it.');
    }

    public function resolveAppeal(Request $request, EvaluationAppeal $appeal): RedirectResponse
    {
        $validated = $request->validate(['response' => ['required', 'string', 'max:2000'], 'reopen' => ['boolean']]);

        $this->evaluations->resolveAppeal($appeal, $validated['response'], (bool) ($validated['reopen'] ?? false), $request->user('admin'));

        return back()->with('success', 'Appeal answered.');
    }

    public function storeCriterion(Request $request): RedirectResponse
    {
        EvaluationCriterion::create($request->validate([
            'name' => ['required', 'string', 'max:120'],
            'weight' => ['required', 'integer', 'min:1', 'max:100'],
            'department_id' => ['nullable', 'integer', Rule::exists('admin.departments', 'id')],
            'source' => ['sometimes', Rule::in(array_keys(Measured::SOURCES))],
        ]));

        return back()->with('success', 'Criterion added.');
    }

    public function updateCriterion(Request $request, EvaluationCriterion $criterion): RedirectResponse
    {
        $criterion->update($request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'weight' => ['sometimes', 'integer', 'min:1', 'max:100'],
            'is_active' => ['sometimes', 'boolean'],
        ]));

        return back()->with('success', 'Saved. Past evaluations keep the weights they were scored with.');
    }
}
