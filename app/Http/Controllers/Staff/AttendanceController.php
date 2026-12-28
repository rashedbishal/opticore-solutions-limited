<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceRequest;
use App\Models\Employee;
use App\Models\OvertimeEntry;
use App\Support\Attendance\AttendanceClock;
use App\Support\Attendance\AttendanceRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "End work" for the signed-in employee (ATT-01): asks for the password, ends
 * the working day, and signs them out.
 */
class AttendanceController extends Controller
{
    public function index(Request $request, AttendanceRequests $requests): Response|RedirectResponse
    {
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        $admin = $request->user('admin');
        $row = fn (AttendanceRequest $r): array => [
            'id' => $r->id,
            'employee' => $r->employee->full_name,
            'kind' => $r->kind,
            'date' => $r->work_date->toDateString(),
            'new_start' => $r->new_start,
            'new_end' => $r->new_end,
            'reason' => $r->reason,
            'status' => $r->status,
        ];
        $tz = AttendanceClock::TIMEZONE;
        $toDecide = AttendanceRequest::query()->with('employee')->where('status', 'pending')->where('employee_id', '!=', $employee->id)->get();
        $deciders = $requests->decidable($toDecide, $admin);

        return Inertia::render('Staff/Attendance', [
            'days' => AttendanceRecord::query()->where('employee_id', $employee->id)->orderByDesc('work_date')->limit(31)->get()->map(fn (AttendanceRecord $r): array => [
                'date' => $r->work_date->toDateString(),
                'started' => $r->started_at->timezone($tz)->format('H:i'),
                'ended' => $r->ended_at?->timezone($tz)->format('H:i'),
                'late_minutes' => $r->late_minutes,
                'source' => $r->start_source,
                'is_off_day' => $r->is_off_day,
            ])->all(),
            'extra' => OvertimeEntry::query()->where('employee_id', $employee->id)->orderByDesc('work_date')->limit(15)->get()->map(fn (OvertimeEntry $o): array => ['id' => $o->id, 'date' => $o->work_date->toDateString(), 'hours' => $o->hours, 'note' => $o->note])->all(),
            'mine' => AttendanceRequest::query()->with('employee')->where('employee_id', $employee->id)->latest()->limit(15)->get()->map($row)->all(),
            'to_decide' => $toDecide->filter(fn (AttendanceRequest $r): bool => $deciders[$r->id] ?? false)->map($row)->values()->all(),
        ]);
    }

    public function submit(Request $request, AttendanceRequests $requests): RedirectResponse
    {
        $validated = $request->validate([
            'kind' => ['required', 'in:correction,field'],
            'work_date' => ['required', 'date_format:Y-m-d'],
            'new_start' => ['nullable', 'date_format:H:i'],
            'new_end' => ['nullable', 'date_format:H:i'],
            'reason' => ['required', 'string', 'max:500'],
        ]);
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->firstOrFail();

        $requests->submit($employee, $validated['kind'], $validated['work_date'], $validated['new_start'] ?? null, $validated['new_end'] ?? null, $validated['reason']);

        return back()->with('success', 'Request sent for approval.');
    }

    public function decide(Request $request, AttendanceRequest $attendanceRequest, AttendanceRequests $requests): RedirectResponse
    {
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'comment' => ['nullable', 'string', 'max:255']]);

        $requests->decide($attendanceRequest, (bool) $validated['approve'], $validated['comment'] ?? null, $request->user('admin'));

        return back()->with('success', 'Done.');
    }

    public function overtime(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'work_date' => ['required', 'date_format:Y-m-d', 'before_or_equal:'.now('Asia/Dhaka')->toDateString(), 'after_or_equal:'.now('Asia/Dhaka')->subDays(30)->toDateString()],
            'hours' => ['required', 'numeric', 'between:0.25,16'],
            'note' => ['required', 'string', 'max:255'],
        ]);
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->with('employmentType')->firstOrFail();

        // Whether extra hours are recorded at all depends on the employment type (ORG-20).
        if (! $employee->employmentType->getAttribute('records_extra_hours')) {
            return back()->withErrors(['hours' => 'Extra hours are not recorded for your employment type.']);
        }

        // Extra hours need a working day on record: you cannot note hours for a day you were not there.
        if (! AttendanceRecord::query()->where('employee_id', $employee->id)->where('work_date', $validated['work_date'])->exists()) {
            return back()->withErrors(['work_date' => 'There is no attendance for that day.']);
        }

        $entry = OvertimeEntry::query()->where('employee_id', $employee->id)->where('work_date', $validated['work_date'])->first()
            ?? new OvertimeEntry(['employee_id' => $employee->id, 'work_date' => $validated['work_date']]);

        $entry->fill(['hours' => $validated['hours'], 'note' => $validated['note']])->save();

        return back()->with('success', 'Extra hours recorded. They are for information and are not paid.');
    }

    public function toggleBreak(Request $request, AttendanceClock $clock): RedirectResponse
    {
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->firstOrFail();
        $record = $clock->open($employee);

        if ($record !== null) {
            $clock->toggleBreak($record);
        }

        return back();
    }

    public function end(Request $request, AttendanceClock $clock): RedirectResponse
    {
        $admin = $request->user('admin');
        $request->validate(['password' => ['required', 'string']]);

        // Only wrong passwords count, so nobody sitting at an unlocked computer can keep guessing.
        $limit = 'staff-end-day:'.$admin->getKey();

        if (RateLimiter::tooManyAttempts($limit, 5)) {
            $minutes = (int) ceil(RateLimiter::availableIn($limit) / 60);

            throw ValidationException::withMessages(['password' => "Too many wrong passwords. Try again in {$minutes} minute(s)."]);
        }

        if (! Hash::check($request->string('password')->toString(), $admin->password)) {
            RateLimiter::hit($limit, 15 * 60);

            throw ValidationException::withMessages(['password' => 'That password is not right.']);
        }

        RateLimiter::clear($limit);

        $employee = Employee::query()->where('admin_id', $admin->getKey())->firstOrFail();
        $record = $clock->open($employee);

        if ($record === null) {
            return back()->with('error', 'No working day is running.');
        }

        $clock->end($record, 'employee');

        Auth::guard('admin')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('staff.login')->with('success', 'Your working day has ended. See you tomorrow.');
    }
}
