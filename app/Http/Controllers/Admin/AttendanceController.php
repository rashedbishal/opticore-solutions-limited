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
use Illuminate\Validation\Rule;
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
        $date = $request->validate(['date' => ['nullable', 'date_format:Y-m-d']])['date'] ?? $clock->today();
        $settings = AttendanceSetting::current();
        $records = AttendanceRecord::query()->where('work_date', $date)->get()->keyBy('employee_id');
        $remote = RemoteWorkDay::query()->where('work_date', $date)->pluck('employee_id')->all();
        // All break minutes for the day in one query (not one per person).
        $breaks = $clock->breaksFor($records->values());
        $overtime = OvertimeEntry::query()->whereBetween('work_date', [substr($date, 0, 7).'-01', $date])->get()->groupBy('employee_id');
        $overtimeNames = Employee::query()->withTrashed()->whereIn('id', $overtime->keys())->pluck('full_name', 'id');
        $waiting = AttendanceRequest::query()->with('employee')->where('status', 'pending')->get();
        $deciders = $requests->decidable($waiting, $request->user('admin'));

        return Inertia::render('Admin/Attendance/Index', [
            'date' => $date,
            'rows' => Employee::query()->whereIn('status', ['active', 'offboarding'])->orderBy('full_name')->get()->map(function (Employee $e) use ($records, $remote, $breaks): array {
                $r = $records->get($e->id);

                return [
                    'employee_id' => $e->id,
                    'name' => $e->full_name,
                    'started' => $r?->started_at->timezone(AttendanceClock::TIMEZONE)->format('H:i'),
                    'ended' => $r?->ended_at?->timezone(AttendanceClock::TIMEZONE)->format('H:i'),
                    'ended_by' => $r?->ended_by,
                    'late_minutes' => $r?->late_minutes,
                    'break_minutes' => $r === null ? null : ($breaks[$r->id]['minutes'] ?? 0),
                    'source' => $r?->start_source,
                    'is_off_day' => $r?->is_off_day,
                    'remote_day' => in_array($e->id, $remote, true),
                ];
            })->all(),
            'waiting' => $waiting->filter(fn (AttendanceRequest $r): bool => $deciders[$r->id] ?? false)->map(fn (AttendanceRequest $r): array => [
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
            'extra_hours' => $overtime->map(fn ($rows, $id): array => ['name' => $overtimeNames[$id] ?? '?', 'hours' => (float) $rows->sum('hours')])->values()->all(),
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
            'office_ips' => ['bail', 'nullable', 'string', 'max:2000', function (string $attribute, mixed $value, \Closure $fail): void {
                // One address or range (like 203.0.113.0/24) per line: a typo here would lock every employee out.
                foreach (preg_split('/\R/', (string) $value) ?: [] as $number => $line) {
                    $line = trim($line);

                    if ($line === '') {
                        continue;
                    }

                    [$ip, $mask] = array_pad(explode('/', $line, 2), 2, null);
                    $v6 = filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false;
                    $ok = filter_var($ip, FILTER_VALIDATE_IP) !== false
                        && ($mask === null || (ctype_digit($mask) && (int) $mask <= ($v6 ? 128 : 32)));

                    if (! $ok) {
                        $fail('Line '.($number + 1).' ("'.mb_substr($line, 0, 40).'") is not an IP address or range.');

                        return;
                    }
                }
            }],
            'break_minutes' => ['required', 'integer', 'min:0', 'max:480'],
            'half_day_after' => ['nullable', 'date_format:H:i'],
            'lates_per_deducted_day' => ['required', 'integer', 'min:0', 'max:31'],
            'weekly_off_days' => ['array', 'max:6'],
            'weekly_off_days.*' => ['integer', 'between:0,6', 'distinct'],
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
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'from_date' => ['required', 'date_format:Y-m-d'],
            'to_date' => ['required', 'date_format:Y-m-d', 'after_or_equal:from_date'],
            'office_start' => ['required', 'date_format:H:i'],
            'office_end' => ['required', 'date_format:H:i', 'after:office_start'],
        ]);

        // Two seasons on the same day would leave it unclear which hours count.
        if (AttendanceSeason::query()->where('from_date', '<=', $validated['to_date'])->where('to_date', '>=', $validated['from_date'])->exists()) {
            return back()->withErrors(['from_date' => 'Another seasonal period already covers some of these days.']);
        }

        AttendanceSeason::create($validated);

        return back()->with('success', 'Seasonal hours added.');
    }

    public function destroySeason(AttendanceSeason $season): RedirectResponse
    {
        $season->delete();

        return back()->with('success', 'Removed.');
    }

    public function toggleRemote(Request $request): RedirectResponse
    {
        $validated = $request->validate(['employee_id' => ['required', 'integer', Rule::exists('admin.employees', 'id')->whereIn('status', ['active', 'offboarding'])], 'work_date' => ['required', 'date_format:Y-m-d']]);
        $query = RemoteWorkDay::query()->where('employee_id', $validated['employee_id'])->where('work_date', $validated['work_date']);

        if ($query->exists()) {
            $query->delete();

            return back()->with('success', 'Remote day removed.');
        }

        RemoteWorkDay::create($validated + ['approved_by_name' => $request->user('admin')->name]);

        return back()->with('success', 'Remote day approved. They can sign in from anywhere that day.');
    }
}
