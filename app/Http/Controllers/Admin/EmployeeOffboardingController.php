<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\Offboarding as OffboardingRecord;
use App\Models\OffboardingItem;
use App\Support\Staff\Offboarding;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * HR: an employee leaving. Access is by the `employees` permission key.
 */
class EmployeeOffboardingController extends Controller implements HasMiddleware
{
    public function __construct(private readonly Offboarding $offboarding) {}

    /**
     * Leaving the company is held apart from the Employees permission.
     *
     * @return array<int, Middleware>
     */
    public static function middleware(): array
    {
        return [new Middleware(function (Request $request, Closure $next) {
            abort_unless($request->user('admin')?->canAccess('employees.discipline'), 403, 'You may not handle leaving.');

            return $next($request);
        })];
    }

    public function show(Employee $employee): Response
    {
        $employee->load('employmentType');
        $records = $employee->offboardings()->with('items')->get();
        $open = $records->firstWhere('status', 'open');

        return Inertia::render('Admin/Employee/Offboarding', [
            'employee' => [
                'id' => $employee->id,
                'name' => $employee->full_name,
                'code' => $employee->employee_code,
                'status' => $employee->status,
                'type' => data_get($employee, 'employmentType.name') ?? '—',
                'notice_days' => data_get($employee, 'employmentType.notice_period_days'),
                'is_team_leader' => $employee->isTeamLeader(),
            ],
            'types' => OffboardingRecord::TYPES,
            'open' => $open === null ? null : $this->record($open),
            'blockers' => $open === null ? [] : $this->blockers($employee, $open),
            'history' => $records->where('status', '!=', 'open')->map(fn (OffboardingRecord $r): array => [
                'id' => $r->id,
                'type' => $r->type,
                'status' => $r->status,
                'last_working_day' => $r->last_working_day->toDateString(),
                'closing_note' => $r->closing_note,
                'status_completed' => $r->status === 'completed',
                'settlement' => [
                    'amount' => $r->settlement_amount,
                    'note' => $r->settlement_note,
                    'paid' => $r->settlement_paid_at !== null,
                ],
            ])->values()->all(),
        ]);
    }

    public function start(Request $request, Employee $employee): RedirectResponse
    {
        $validated = $request->validate([
            'type' => ['required', Rule::in(OffboardingRecord::TYPES)],
            'reason' => ['nullable', 'string', 'max:2000'],
            'notice_given_on' => ['required', 'date'],
            'last_working_day' => ['nullable', 'date', 'after_or_equal:notice_given_on'],
        ]);

        $this->offboarding->start(
            $employee,
            $validated['type'],
            $validated['reason'] ?? null,
            Carbon::parse($validated['notice_given_on']),
            isset($validated['last_working_day']) ? Carbon::parse($validated['last_working_day']) : null,
            $request->user('admin'),
        );

        return back()->with('success', 'Leaving process started. Work through the checklist.');
    }

    public function settlement(Request $request, Employee $employee, OffboardingRecord $offboarding): RedirectResponse
    {
        abort_unless($offboarding->employee_id === $employee->id, 404);

        $validated = $request->validate([
            'settlement_amount' => ['required', 'numeric', 'min:0', 'max:100000000'],
            'settlement_note' => ['nullable', 'string', 'max:2000'],
            'paid' => ['boolean'],
        ]);

        // The settlement is worked out around the last day, so it can be entered while the process is open and after it
        // is completed (that is where the screen offers it); a cancelled process means the person stayed, so none is due.
        if ($offboarding->status === 'cancelled') {
            return back()->with('error', 'This leaving process was cancelled, so there is no settlement to record.');
        }

        if ($offboarding->settlement_paid_at !== null) {
            return back()->with('error', 'The settlement is already paid and cannot be changed.');
        }

        $offboarding->update([
            'settlement_amount' => $validated['settlement_amount'],
            'settlement_note' => $validated['settlement_note'] ?? null,
            'settlement_paid_at' => ($validated['paid'] ?? false) ? now() : null,
        ]);

        return back()->with('success', 'Final settlement saved.');
    }

    public function tick(Request $request, Employee $employee, OffboardingItem $item): RedirectResponse
    {
        abort_unless($item->offboarding->employee_id === $employee->id, 404);

        $validated = $request->validate(['done' => ['required', 'boolean'], 'note' => ['nullable', 'string', 'max:255']]);

        $this->offboarding->tick($item, (bool) $validated['done'], $validated['note'] ?? null, $request->user('admin'));

        return back();
    }

    public function cancel(Employee $employee, OffboardingRecord $offboarding): RedirectResponse
    {
        abort_unless($offboarding->employee_id === $employee->id, 404);

        $this->offboarding->cancel($offboarding);

        return back()->with('success', 'Leaving process cancelled. The employee stays.');
    }

    public function complete(Request $request, Employee $employee, OffboardingRecord $offboarding): RedirectResponse
    {
        abort_unless($offboarding->employee_id === $employee->id, 404);

        $validated = $request->validate(['closing_note' => ['nullable', 'string', 'max:2000']]);

        $this->offboarding->complete($offboarding, $validated['closing_note'] ?? null);

        return back()->with('success', 'Done. The employee is marked as left and their login is switched off.');
    }

    /**
     * @return array<string, mixed>
     */
    private function record(OffboardingRecord $record): array
    {
        return [
            'id' => $record->id,
            'type' => $record->type,
            'reason' => $record->reason,
            'notice_given_on' => $record->notice_given_on->toDateString(),
            'last_working_day' => $record->last_working_day->toDateString(),
            'started_by' => $record->started_by_name,
            'items' => $record->items->map(fn (OffboardingItem $i): array => [
                'id' => $i->id,
                'title' => $i->title,
                'done' => $i->done_at !== null,
                'done_by' => $i->done_by_name,
                'note' => $i->note,
            ])->all(),
        ];
    }

    /**
     * What stops the last step, so HR sees it before pressing the button.
     *
     * @return array<int, string>
     */
    private function blockers(Employee $employee, OffboardingRecord $record): array
    {
        $blockers = [];
        $led = $employee->ledDepartments()->pluck('name')->all();
        $reports = $employee->directReports()->where('status', '!=', 'former')->pluck('full_name')->all();

        if ($led !== []) {
            $blockers[] = 'Team Leader of '.implode(', ', $led).': choose another Team Leader first.';
        }

        if ($reports !== []) {
            $blockers[] = 'Still managing: '.implode(', ', $reports).'. Change who they report to first.';
        }

        if ($record->last_working_day->toDateString() > now('Asia/Dhaka')->toDateString()) {
            $blockers[] = "Last working day is {$record->last_working_day->format('d M Y')}: completing is possible from that day.";
        }

        $undone = $record->items->whereNull('done_at')->count();
        if ($undone > 0) {
            $blockers[] = "{$undone} checklist step(s) not done.";
        }

        return $blockers;
    }
}
