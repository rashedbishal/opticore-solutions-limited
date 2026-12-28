<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AttendanceRecord;
use App\Models\Department;
use App\Models\Employee;
use App\Models\EmployeeDocument;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use App\Models\Meeting;
use App\Models\Payslip;
use App\Models\ProjectStatus;
use App\Models\ProjectTask;
use App\Models\StaffChatMessage;
use App\Models\StaffChatRoom;
use App\Models\StaffNotice;
use App\Rules\GenuineUpload;
use App\Support\AgencySettings;
use App\Support\Announcements\Announcements;
use App\Support\Attendance\AttendanceClock;
use App\Support\Chat\StaffChat;
use App\Support\Finance\Expenses;
use App\Support\Leave\Leaves;
use App\Support\Projects\Projects;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Version 1 of the staff API (ARC-05): an employee's own tasks, alerts, leave
 * and payslips, read only. Tokens are made from inside the staff portal, after
 * the normal sign-in and two-step check, so the API never skips either.
 */
class StaffApiController extends Controller
{
    private function employee(Request $request): Employee
    {
        return Employee::query()->where('admin_id', $request->user()->getKey())->firstOrFail();
    }

    /**
     * Made from the signed-in portal; shown once.
     */
    public function issue(Request $request): RedirectResponse
    {
        $request->validate(['device' => ['nullable', 'string', 'max:60']]);

        return back()->with('success', 'Your token (copy it now, it is not shown again): '.$request->user('admin')->createToken($request->input('device') ?? 'staff api')->plainTextToken);
    }

    public function me(Request $request): JsonResponse
    {
        $e = $this->employee($request)->load('department', 'designation');

        return response()->json(['data' => ['name' => $e->full_name, 'code' => $e->employee_code, 'department' => $e->department->name, 'designation' => $e->designation->name]]);
    }

    public function tasks(Request $request): JsonResponse
    {
        $e = $this->employee($request);

        return response()->json(['data' => ProjectTask::query()->with('subProject.project')
            ->whereIn('id', DB::table('project_task_assignees')->where('employee_id', $e->id)->select('project_task_id'))
            ->whereHas('status', fn ($q) => $q->where('is_finished', false))->orderByRaw('due_on asc nulls last')->limit(100)->get()
            ->map(fn (ProjectTask $t): array => ['id' => $t->id, 'title' => $t->title, 'project' => $t->subProject->project->reference, 'priority' => $t->getAttribute('priority'), 'due_on' => $t->due_on?->toDateString()])->all()]);
    }

    public function alerts(Request $request): JsonResponse
    {
        return response()->json(['data' => StaffNotice::query()->where('admin_id', $request->user()->getKey())->latest('id')->limit(50)->get()
            ->map(fn (StaffNotice $n): array => ['title' => $n->title, 'body' => $n->body, 'url' => $n->url, 'read' => $n->read_at !== null, 'at' => $n->created_at->toIso8601String()])->all()]);
    }

    public function leave(Request $request, Leaves $leaves): JsonResponse
    {
        $e = $this->employee($request);

        return response()->json(['data' => LeaveType::query()->where('is_active', true)->get()
            ->map(fn (LeaveType $t): array => ['type' => $t->name, 'entitled' => $leaves->entitled($e, $t->id), 'left' => $leaves->balance($e, $t->id, (int) substr(app(AttendanceClock::class)->today(), 0, 4))])->all()]);
    }

    public function payslips(Request $request): JsonResponse
    {
        $e = $this->employee($request);

        return response()->json(['data' => Payslip::query()->with('run')->where('employee_id', $e->id)->whereHas('run', fn ($q) => $q->where('status', 'paid'))->get()
            ->sortByDesc(fn (Payslip $p) => $p->run->period)->values()
            ->map(fn (Payslip $p): array => ['period' => $p->run->period, 'net' => $p->net, 'pay_method' => $p->pay_method])->all()]);
    }

    /**
     * Ask for leave, exactly as the portal does: the same rules and the same approvers.
     */
    public function requestLeave(Request $request, Leaves $leaves): JsonResponse
    {
        $validated = $request->validate([
            'leave_type_id' => ['required', 'integer', 'exists:admin.leave_types,id'],
            'from' => ['required', 'date'],
            'to' => ['required', 'date', 'after_or_equal:from'],
            'half_day' => ['sometimes', 'boolean'],
            'hours' => ['nullable', 'numeric', 'min:0.5'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        try {
            $leave = $leaves->request($this->employee($request), (int) $validated['leave_type_id'], Carbon::parse($validated['from']), Carbon::parse($validated['to']), (bool) ($validated['half_day'] ?? false), $validated['reason'] ?? null, isset($validated['hours']) ? (string) $validated['hours'] : null);
        } catch (ValidationException $e) {
            return response()->json(['message' => collect($e->errors())->flatten()->first()], 422);
        }

        return response()->json(['data' => ['id' => $leave->id, 'status' => $leave->status]], 201);
    }

    /**
     * Today's working day and the last month, as the attendance screen shows them.
     */
    public function attendance(Request $request, AttendanceClock $clock): JsonResponse
    {
        $e = $this->employee($request);
        $open = $clock->open($e);
        $tz = AttendanceClock::TIMEZONE;
        $today = AttendanceRecord::query()->where('employee_id', $e->id)->whereDate('work_date', $clock->today())->first();

        return response()->json(['data' => [
            'today' => $today === null ? null : [
                'started' => $today->started_at->timezone($tz)->format('H:i'),
                'ended' => $today->ended_at?->timezone($tz)->format('H:i'),
                'late_minutes' => $today->late_minutes,
                'source' => $today->start_source,
            ] + $clock->breaks($today),
            'running' => $open !== null,
            'days' => AttendanceRecord::query()->where('employee_id', $e->id)->orderByDesc('work_date')->limit(31)->get()->map(fn (AttendanceRecord $r): array => [
                'date' => $r->work_date->toDateString(),
                'started' => $r->started_at->timezone($tz)->format('H:i'),
                'ended' => $r->ended_at?->timezone($tz)->format('H:i'),
                'late_minutes' => $r->late_minutes,
                'is_off_day' => $r->is_off_day,
            ])->all(),
        ]]);
    }

    /**
     * Start the day. Same rule as signing in to the portal: from the office
     * network or on an approved remote day.
     */
    public function attendanceStart(Request $request, AttendanceClock $clock): JsonResponse
    {
        $e = $this->employee($request);
        $source = $clock->source($e, $request->ip());

        if ($source === null) {
            return response()->json(['message' => 'You can start your day from the office network or on an approved remote day.'], 422);
        }

        $record = $clock->start($e, $request->ip(), $source);

        return response()->json(['data' => ['started' => $record->started_at->timezone(AttendanceClock::TIMEZONE)->format('H:i'), 'source' => $record->start_source]], 201);
    }

    public function attendanceBreak(Request $request, AttendanceClock $clock): JsonResponse
    {
        $record = $clock->open($this->employee($request));

        if ($record === null) {
            return response()->json(['message' => 'No working day is running.'], 422);
        }

        $clock->toggleBreak($record);

        return response()->json(['data' => $clock->breaks($record)]);
    }

    public function attendanceEnd(Request $request, AttendanceClock $clock): JsonResponse
    {
        $record = $clock->open($this->employee($request));

        if ($record === null) {
            return response()->json(['message' => 'No working day is running.'], 422);
        }

        $clock->end($record, 'employee');

        return response()->json(['data' => ['ended' => $record->ended_at?->timezone(AttendanceClock::TIMEZONE)->format('H:i')]]);
    }

    /**
     * Move a task along, on the same rule as the portal: its assignees or the
     * Team Leader of its department.
     */
    public function taskStatus(Request $request, string $task, Projects $projects): JsonResponse
    {
        $e = $this->employee($request);
        $model = ProjectTask::query()->with('subProject')->findOrFail($task);
        $validated = $request->validate(['status_id' => ['required', 'integer', 'exists:project_statuses,id']]);
        $leads = Department::query()->whereKey($model->subProject->department_id)->where('team_leader_employee_id', $e->id)->exists();

        abort_unless(in_array($e->id, $model->assigneeIds(), true) || $leads, 404);

        try {
            $projects->setTaskStatus($model, (int) $validated['status_id']);
        } catch (ValidationException $ex) {
            return response()->json(['message' => collect($ex->errors())->flatten()->first()], 422);
        }

        return response()->json(['data' => ['status_id' => $model->refresh()->status_id]]);
    }

    public function statuses(): JsonResponse
    {
        return response()->json(['data' => ProjectStatus::query()->orderBy('sort_order')->orderBy('id')->get(['id', 'name', 'is_finished'])->all()]);
    }

    public function announcements(Request $request, Announcements $announcements): JsonResponse
    {
        $e = $this->employee($request);
        $items = $announcements->forEmployee($e);
        $items->each(fn (Announcement $a) => $announcements->markRead($a, $e));

        return response()->json(['data' => $items->map(fn (Announcement $a): array => ['id' => $a->id, 'title' => $a->title, 'body' => $a->body, 'sender' => $a->sender_name, 'sent' => $a->created_at->toDateString()])->all()]);
    }

    public function leaveRequests(Request $request): JsonResponse
    {
        return response()->json(['data' => LeaveRequest::query()->with('type')->where('employee_id', $this->employee($request)->id)->latest()->limit(50)->get()
            ->map(fn (LeaveRequest $l): array => ['id' => $l->id, 'type' => $l->type->name, 'from' => $l->from_date->toDateString(), 'to' => $l->to_date->toDateString(), 'days' => $l->days, 'hours' => $l->getAttribute('hours'), 'status' => $l->status])->all()]);
    }

    public function cancelLeave(Request $request, string $leave, Leaves $leaves): JsonResponse
    {
        $e = $this->employee($request);
        $model = LeaveRequest::query()->where('employee_id', $e->id)->findOrFail($leave);

        try {
            $result = $leaves->cancel($model, $e);
        } catch (ValidationException $ex) {
            return response()->json(['message' => collect($ex->errors())->flatten()->first()], 422);
        }

        return response()->json(['data' => ['status' => $result->status]]);
    }

    public function expenses(Request $request, Expenses $expenses): JsonResponse
    {
        $e = $this->employee($request);
        $names = ExpenseCategory::query()->pluck('name', 'id');

        return response()->json(['data' => [
            'categories' => ExpenseCategory::query()->where('is_active', true)->orderBy('name')->get(['id', 'name'])->all(),
            'projects' => $expenses->projectsFor($e)->map(fn ($p): array => ['id' => $p->id, 'name' => "{$p->reference} {$p->name}"])->all(),
            'receipt_required_over' => AgencySettings::int('finance.receipt_required_over'),
            'mine' => Expense::query()->where('employee_id', $e->id)->latest()->limit(30)->get()->map(fn (Expense $x): array => [
                'reference' => $x->reference, 'category' => $names[$x->expense_category_id] ?? '', 'amount' => $x->amount, 'spent_on' => $x->spent_on->toDateString(),
                'description' => $x->description, 'status' => $x->status,
            ])->all(),
        ]]);
    }

    public function submitExpense(Request $request, Expenses $expenses): JsonResponse
    {
        $validated = $request->validate([
            'expense_category_id' => ['required', 'integer', 'exists:expense_categories,id'],
            'amount' => ['required', 'numeric', 'min:1', 'max:100000000'],
            'spent_on' => ['required', 'date', 'before_or_equal:'.now('Asia/Dhaka')->toDateString()],
            'description' => ['required', 'string', 'max:500'],
            'project_id' => ['nullable', 'string'],
            'receipt' => ['nullable', 'file', 'max:10240', 'mimes:jpg,jpeg,png,pdf'],
        ]);

        try {
            $expense = $expenses->submit($this->employee($request), $validated['expense_category_id'], (string) $validated['amount'], $validated['spent_on'], $validated['description'], $request->file('receipt'), $validated['project_id'] ?? null);
        } catch (ValidationException $ex) {
            return response()->json(['message' => collect($ex->errors())->flatten()->first()], 422);
        }

        return response()->json(['data' => ['reference' => $expense->reference, 'status' => $expense->status]], 201);
    }

    public function meetings(Request $request): JsonResponse
    {
        $e = $this->employee($request);

        return response()->json(['data' => Meeting::query()->whereHas('attendees', fn ($q) => $q->where('employee_id', $e->id))
            ->where('starts_at', '>=', now()->subHours(2))->orderBy('starts_at')->limit(50)->get()
            ->map(fn (Meeting $m): array => ['id' => $m->id, 'title' => $m->title, 'starts_at' => $m->starts_at->toIso8601String(), 'organizer' => $m->organizer_name, 'status' => $m->status])->all()]);
    }

    public function chatRooms(Request $request): JsonResponse
    {
        $e = $this->employee($request);
        $read = DB::connection('admin')->table('staff_chat_members')->where('employee_id', $e->id)->pluck('last_read_message_id', 'staff_chat_room_id');

        return response()->json(['data' => StaffChatRoom::query()->with('members')->whereHas('members', fn ($q) => $q->where('employees.id', $e->id))
            ->orderByRaw('last_message_at desc nulls last')->orderByDesc('id')->get()
            ->map(fn (StaffChatRoom $r): array => ['id' => $r->id, 'title' => $r->titleFor($e->id), 'is_group' => $r->is_group, 'unread' => $r->messages()->where('id', '>', $read[$r->id] ?? 0)->count()])->all()]);
    }

    public function chatMessages(Request $request, string $room, StaffChat $chat): JsonResponse
    {
        $e = $this->employee($request);
        $model = StaffChatRoom::query()->findOrFail($room);
        abort_unless($chat->isMember($model, $e), 404);

        $messages = $model->messages()->latest('id')->limit(100)->get()->reverse()->values();
        $messages->isNotEmpty() && $chat->markRead($model, $e, $messages->last()->id);

        return response()->json(['data' => $messages->map(fn (StaffChatMessage $m): array => [
            'id' => $m->id, 'mine' => $m->employee_id === $e->id, 'sender' => $m->sender_name, 'body' => $m->body, 'file' => $m->attachment_name, 'at' => $m->created_at->toIso8601String(),
        ])->all()]);
    }

    public function chatSend(Request $request, string $room, StaffChat $chat): JsonResponse
    {
        $e = $this->employee($request);
        $model = StaffChatRoom::query()->findOrFail($room);
        abort_unless($chat->isMember($model, $e), 404);
        $validated = $request->validate(['body' => ['required_without:file', 'nullable', 'string', 'max:5000'], 'file' => ['nullable', 'file', 'extensions:'.implode(',', config('uploads.chat.extensions')), new GenuineUpload, 'max:'.config('uploads.chat.max_kb')]]);

        $message = $chat->send($model, $e, (string) ($validated['body'] ?? ''), $request->file('file'));

        return response()->json(['data' => ['id' => $message->id]], 201);
    }

    public function documents(Request $request): JsonResponse
    {
        $e = $this->employee($request);

        return response()->json(['data' => EmployeeDocument::query()->where('employee_id', $e->id)->latest()->get()
            ->map(fn (EmployeeDocument $d): array => ['id' => $d->id, 'title' => $d->title, 'file' => $d->original_name, 'added' => $d->created_at->toDateString()])->all()]);
    }

    public function document(Request $request, string $document): StreamedResponse
    {
        $model = EmployeeDocument::query()->where('employee_id', $this->employee($request)->id)->findOrFail($document);
        abort_unless(Storage::disk('local')->exists($model->file_path), 404);

        return Storage::disk('local')->download($model->file_path, $model->original_name);
    }

    public function readAlerts(Request $request): JsonResponse
    {
        StaffNotice::query()->where('admin_id', $request->user()->getKey())->whereNull('read_at')->update(['read_at' => now()]);

        return response()->json(['data' => ['ok' => true]]);
    }
}
