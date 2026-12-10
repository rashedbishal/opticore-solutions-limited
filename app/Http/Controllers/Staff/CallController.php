<?php

namespace App\Http\Controllers\Staff;

use App\Events\StaffCallSignal;
use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\StaffCall;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * One-to-one staff calls. Sound and picture go browser to browser; the server
 * only passes the set-up messages and keeps the history.
 */
class CallController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate(['employee_id' => ['required', 'integer'], 'video' => ['required', 'boolean']]);
        $caller = $this->employee($request);
        $callee = Employee::query()->where('status', 'active')->findOrFail($validated['employee_id']);

        if ($callee->id === $caller->id) {
            throw ValidationException::withMessages(['employee_id' => 'Choose a colleague.']);
        }

        $call = StaffCall::create(['caller_employee_id' => $caller->id, 'callee_employee_id' => $callee->id, 'video' => $validated['video']]);

        return response()->json(['id' => $call->id]);
    }

    /**
     * Only the two people in the call may send, and only to each other.
     */
    public function signal(Request $request, StaffCall $call): JsonResponse
    {
        $validated = $request->validate([
            'type' => ['required', 'in:offer,answer,ice,end'],
            'data' => ['nullable', 'array'],
            'data.sdp' => ['nullable', 'string', 'max:100000'],
            'data.candidate' => ['nullable', 'string', 'max:2000'],
        ]);
        $me = $this->employee($request);
        abort_unless(in_array($me->id, [$call->caller_employee_id, $call->callee_employee_id], true), 404);
        abort_if($call->ended_at !== null && $validated['type'] !== 'end', 409, 'The call has ended.');

        $other = Employee::query()->findOrFail($me->id === $call->caller_employee_id ? $call->callee_employee_id : $call->caller_employee_id);

        if ($validated['type'] === 'answer' && $me->id === $call->callee_employee_id) {
            $call->update(['answered_at' => now()]);
        }

        if ($validated['type'] === 'end' && $call->ended_at === null) {
            $call->update(['ended_at' => now()]);
        }

        // Taken from the request rather than the validated list, which drops
        // the other fields a browser needs on a connection candidate.
        StaffCallSignal::dispatch((int) $other->admin_id, [
            'call' => $call->id,
            'type' => $validated['type'],
            'video' => $call->video,
            'from' => $me->full_name,
            'data' => $request->input('data'),
        ]);

        return response()->json(['ok' => true]);
    }

    private function employee(Request $request): Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->firstOrFail();
    }
}
