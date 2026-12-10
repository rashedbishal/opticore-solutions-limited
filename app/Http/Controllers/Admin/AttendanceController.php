<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceRequest;
use App\Models\AttendanceSeason;
use App\Models\AttendanceSetting;
use App\Models\Employee;
use App\Models\OvertimeEntry;
use App\Models\RemoteWorkDay;
use App\Support\Attendance\AttendanceClock;
use App\Support\Attendance\AttendanceRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * HR: the day's attendance, the attendance rules and approved remote days.
 * Gated by the `attendance` permission key.
 */
class AttendanceController extends Controller
{
    public function index(Request $request, AttendanceClock $clock, AttendanceRequests $requests): Response
    {
        $date = $request->validate(['date' => ['nullable', 'date']])['date'] ?? $clock->today();
        $settings = AttendanceSetting::current();
        $records = AttendanceRecord::query()->whereDate('work_date', $date)->get()->keyBy('employee_id');
        $remote = RemoteWorkDay::query()->whereDate('work_date', $date)->pluck('employee_id')->all();

        return Inertia::render('Admin/Attendance/Index', [
            'date' => $date,
            'rows' => Employee::query()->whereIn('status', ['active', 'offboarding'])->orderBy('full_name')->get()->map(function (Employee $e) use ($records, $remote): array {
                $r = $records->get($e->id);

                return [
                    'employee_id' => $e->id,
                    'name' => $e->full_name,
                    'started' => $r?->started_at->timezone(AttendanceClock::TIMEZONE)->format('H:i'),
                    'ended' => $r?->ended_at?->timezone(AttendanceClock::TIMEZONE)->format('H:i'),
                    'ended_by' => $r?->ended_by,
                    'late_minutes' => $r?->late_minutes,
                    'break_minutes' => $r === null ? null : app(AttendanceClock::class)->breaks($r)['minutes'],
                    'source' => $r?->start_source,
                    'is_off_day' => $r?->is_off_day,
                    'remote_day' => in_array($e->id, $remote, true),
                ];
            })->all(),
            'waiting' => AttendanceRequest::query()->with('employee')->where('status', 'pending')->get()
                ->filter(fn (AttendanceRequest $r): bool => $requests->mayDecide($r, $request->user('admin')))->map(fn (AttendanceRequest $r): array => [
                    'id' => $r->id,
                    'employee' => $r->employee->full_name,
                    'kind' => $r->kind,
                    'date' => $r->work_date->toDateString(),
                    'new_start' => $r->new_start,
                    'new_end' => $r->new_end,
                    'reason' => $r->reason,
                ])->values()->all(),
            'settings' => [
                'office_start' => $settings->office_start,
                'office_end' => $settings->office_end,
                'grace_minutes' => $settings->grace_minutes,
                'office_ips' => (string) $settings->office_ips,
                'weekly_off_days' => $settings->weekly_off_days,
                'break_minutes' => $settings->break_minutes,
                'half_day_after' => (string) $settings->half_day_after,
                'lates_per_deducted_day' => $settings->lates_per_deducted_day,
            ],
            'extra_hours' => OvertimeEntry::query()->whereBetween('work_date', [substr($date, 0, 7).'-01', $date])->get()
                ->groupBy('employee_id')->map(fn ($rows, $id): array => ['name' => Employee::query()->withTrashed()->whereKey($id)->value('full_name') ?? '?', 'hours' => (float) $rows->sum('hours')])->values()->all(),
            'seasons' => AttendanceSeason::query()->orderByDesc('from_date')->limit(20)->get()->map(fn (AttendanceSeason $s): array => [
                'id' => $s->id,
                'name' => $s->name,
                'from' => $s->from_date->toDateString(),
                'to' => $s->to_date->toDateString(),
                'start' => $s->office_start,
                'end' => $s->office_end,
            ])->all(),
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'office_start' => ['required', 'date_format:H:i'],
            'office_end' => ['required', 'date_format:H:i', 'after:office_start'],
            'grace_minutes' => ['required', 'integer', 'min:0', 'max:180'],
            'office_ips' => ['nullable', 'string', 'max:2000'],
            'break_minutes' => ['required', 'integer', 'min:0', 'max:480'],
            'half_day_after' => ['nullable', 'date_format:H:i'],
            'lates_per_deducted_day' => ['required', 'integer', 'min:0', 'max:31'],
            'weekly_off_days' => ['array'],
            'weekly_off_days.*' => ['integer', 'between:0,6'],
        ]);

        AttendanceSetting::current()->update($validated + ['weekly_off_days' => $validated['weekly_off_days'] ?? []]);

        return back()->with('success', 'Attendance rules saved.');
    }

    public function decideRequest(Request $request, AttendanceRequest $attendanceRequest, AttendanceRequests $requests): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'comment' => ['nullable', 'string', 'max:255']]);

        $requests->decide($attendanceRequest, (bool) $validated['approve'], $validated['comment'] ?? null, $request->user('admin'));

        return back()->with('success', 'Done.');
    }

    public function storeSeason(Request $request): RedirectResponse
    {
        AttendanceSeason::create($request->validate([
            'name' => ['required', 'string', 'max:80'],
            'from_date' => ['required', 'date'],
            'to_date' => ['required', 'date', 'after_or_equal:from_date'],
            'office_start' => ['required', 'date_format:H:i'],
            'office_end' => ['required', 'date_format:H:i', 'after:office_start'],
        ]));

        return back()->with('success', 'Seasonal hours added.');
    }

    public function destroySeason(AttendanceSeason $season): RedirectResponse
    {
        $season->delete();

        return back()->with('success', 'Removed.');
    }

    public function toggleRemote(Request $request): RedirectResponse
    {
        $validated = $request->validate(['employee_id' => ['required', 'integer', 'exists:admin.employees,id'], 'work_date' => ['required', 'date']]);
        $query = RemoteWorkDay::query()->where('employee_id', $validated['employee_id'])->whereDate('work_date', $validated['work_date']);

        if ($query->exists()) {
            $query->delete();

            return back()->with('success', 'Remote day removed.');
        }

        RemoteWorkDay::create($validated + ['approved_by_name' => $request->user('admin')->name]);

        return back()->with('success', 'Remote day approved. They can sign in from anywhere that day.');
    }
}
