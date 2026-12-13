<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\LeaveType;
use App\Models\Payslip;
use App\Models\ProjectTask;
use App\Models\StaffNotice;
use App\Support\Leave\Leaves;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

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

        return back()->with('success', 'Your token (copy it now, it is not shown again): '.$request->user('admin')->createToken($request->input('device', 'staff api'))->plainTextToken);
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
            ->map(fn (ProjectTask $t): array => ['id' => $t->id, 'title' => $t->title, 'project' => $t->subProject->project->reference, 'due_on' => $t->due_on?->toDateString()])->all()]);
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
            ->map(fn (LeaveType $t): array => ['type' => $t->name, 'entitled' => $leaves->entitled($e, $t->id), 'left' => $leaves->balance($e, $t->id, (int) now()->year)])->all()]);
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

    public function readAlerts(Request $request): JsonResponse
    {
        StaffNotice::query()->where('admin_id', $request->user()->getKey())->whereNull('read_at')->update(['read_at' => now()]);

        return response()->json(['data' => ['ok' => true]]);
    }
}
