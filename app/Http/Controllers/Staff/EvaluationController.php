<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\Evaluation;
use App\Models\EvaluationParticipant;
use App\Support\AgencySettings;
use App\Support\Attendance\AttendanceClock;
use App\Support\Performance\Evaluations;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The employee's own published results (and appeal), and a Team Leader's
 * scoring of their team.
 */
class EvaluationController extends Controller
{
    public function __construct(private readonly Evaluations $evaluations) {}

    public function index(Request $request): Response|RedirectResponse
    {
        $employee = $this->employee($request);

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        $period = now(AttendanceClock::TIMEZONE)->format('Y-m');
        $windowDays = AgencySettings::int('performance.appeal_window_days');
        $team = $employee->isTeamLeader()
            ? Employee::query()->where('department_id', $employee->department_id)->where('status', 'active')->where('id', '!=', $employee->id)->orderBy('full_name')->get()
            : collect();
        $asked = EvaluationParticipant::query()->where('marker_employee_id', $employee->id)->orderByDesc('period')->limit(20)->get();
        // Names and published months for the whole list at once.
        $names = Employee::query()->whereIn('id', $asked->pluck('employee_id'))->pluck('full_name', 'id');
        $published = Evaluation::query()->where('status', 'published')->whereIn('employee_id', $asked->pluck('employee_id'))->get(['employee_id', 'period'])
            ->mapWithKeys(fn (Evaluation $e): array => ["{$e->employee_id}:{$e->period}" => true]);

        $done = Evaluation::query()->where('period', $period)->whereIn('employee_id', $team->pluck('id'))->get()->keyBy('employee_id');

        return Inertia::render('Staff/Evaluations', [
            'period' => $period,
            'results' => Evaluation::query()->with(['scores', 'appeal'])->where('employee_id', $employee->id)->where('status', 'published')->orderByDesc('period')->limit(12)->get()->map(fn (Evaluation $e): array => [
                'id' => $e->id,
                'period' => $e->period,
                'total' => $e->total_score,
                'comment' => $e->comment,
                'scores' => $e->scores->map(fn ($s): array => ['name' => $s->criterion_name, 'weight' => $s->weight, 'score' => $s->score])->all(),
                'can_appeal' => $e->appeal === null && $e->published_at?->addDays($windowDays)->isFuture() === true,
                'appeal' => $e->appeal === null ? null : ['status' => $e->appeal->status, 'response' => $e->appeal->response],
            ])->all(),
            'rollups' => $this->evaluations->rollups($employee, (int) substr(app(AttendanceClock::class)->today(), 0, 4)),
            // People this employee was asked to mark.
            'asked' => $asked->map(fn (EvaluationParticipant $p): array => [
                'id' => $p->id,
                'name' => $names[$p->employee_id] ?? null,
                'period' => $p->period,
                'score' => $p->score,
                'open' => ! $published->has("{$p->employee_id}:{$p->period}"),
            ])->all(),
            'team' => $team->map(fn (Employee $m): array => ['id' => $m->id, 'name' => $m->full_name, 'status' => $done->get($m->id)?->status])->all(),
        ]);
    }

    public function mark(Request $request, EvaluationParticipant $participant): RedirectResponse
    {
        abort_unless($this->employee($request)?->id === $participant->marker_employee_id, 404);

        $validated = $request->validate(['score' => ['required', 'numeric', 'between:0,10'], 'comment' => ['nullable', 'string', 'max:1000']]);

        $this->evaluations->mark($participant, (float) $validated['score'], $validated['comment'] ?? null);

        return back()->with('success', 'Score saved.');
    }

    public function score(Request $request, Employee $member): Response
    {
        $period = $request->validate(['period' => ['required', 'regex:/^\d{4}-(0[1-9]|1[0-2])$/']])['period'];
        abort_unless($this->evaluations->mayScore($request->user('admin'), $member), 403);

        return Inertia::render('Staff/EvaluationScore', ['form' => $this->evaluations->form($member, $period)]);
    }

    public function save(Request $request, Employee $member): RedirectResponse
    {
        $validated = $request->validate([
            'period' => ['required', 'string'],
            'scores' => ['required', 'array'],
            'comment' => ['nullable', 'string', 'max:2000'],
            'submit' => ['boolean'],
        ]);

        $this->evaluations->save($member, $validated['period'], $validated['scores'], $validated['comment'] ?? null, (bool) ($validated['submit'] ?? false), $request->user('admin'));

        return redirect()->route('staff.evaluations')->with('success', 'Saved.');
    }

    public function appeal(Request $request, Evaluation $evaluation): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'max:2000']]);

        $this->evaluations->appeal($evaluation, $this->employee($request) ?? abort(403), $validated['reason']);

        return back()->with('success', 'Your appeal was sent to HR.');
    }

    private function employee(Request $request): ?Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();
    }
}
