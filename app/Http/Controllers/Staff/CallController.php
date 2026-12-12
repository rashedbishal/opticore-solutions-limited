<?php

namespace App\Http\Controllers\Staff;

use App\Events\StaffCallSignal;
use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\StaffCall;
use App\Models\StaffCallParticipant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Staff calls, one-to-one or up to four people. Sound and picture go browser to
 * browser; the server only passes the set-up messages and keeps the history.
 */
class CallController extends Controller
{
    public const MAX_PEOPLE = 4;

    /**
     * Ring the chosen colleagues.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_ids' => ['required', 'array', 'min:1', 'max:'.(self::MAX_PEOPLE - 1)],
            'employee_ids.*' => ['integer', 'distinct'],
            'video' => ['required', 'boolean'],
        ]);
        $caller = $this->employee($request);
        $invited = Employee::query()->where('status', 'active')->whereIn('id', $validated['employee_ids'])->where('id', '!=', $caller->id)->get();

        if ($invited->count() !== count($validated['employee_ids'])) {
            throw ValidationException::withMessages(['employee_ids' => 'Choose colleagues who work here.']);
        }

        $call = DB::connection('admin')->transaction(function () use ($caller, $invited, $validated): StaffCall {
            $call = StaffCall::create(['caller_employee_id' => $caller->id, 'callee_employee_id' => $invited->first()->id, 'video' => $validated['video']]);
            $call->participants()->create(['employee_id' => $caller->id, 'joined_at' => now()]);
            $invited->each(fn (Employee $e) => $call->participants()->create(['employee_id' => $e->id]));

            return $call;
        });

        $invited->each(fn (Employee $e) => $this->send($e, $call, 'ring', $caller));

        return response()->json(['id' => $call->id]);
    }

    /**
     * Answer. Returns the people already in, whom the newcomer then connects to.
     */
    public function join(Request $request, StaffCall $call): JsonResponse
    {
        $me = $this->employee($request);

        // Locked so that two people answering together still see each other.
        $others = DB::connection('admin')->transaction(function () use ($call, $me) {
            $locked = StaffCall::query()->lockForUpdate()->findOrFail($call->id);
            $mine = $locked->participants()->where('employee_id', $me->id)->first();
            abort_if($mine === null, 404);
            abort_if($locked->ended_at !== null || $mine->left_at !== null, 409, 'The call has ended.');

            $others = $locked->participants()->where('employee_id', '!=', $me->id)->whereNotNull('joined_at')->whereNull('left_at')->pluck('employee_id');
            $mine->update(['joined_at' => $mine->joined_at ?? now()]);
            $locked->update(['answered_at' => $locked->answered_at ?? now()]);

            return $others;
        });

        return response()->json(['peers' => Employee::query()->whereIn('id', $others)->get()->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name])->all()]);
    }

    /**
     * Pass a set-up message from one person in the call to another.
     */
    public function signal(Request $request, StaffCall $call): JsonResponse
    {
        $validated = $request->validate([
            'to' => ['required', 'integer'],
            'type' => ['required', 'in:offer,answer,ice'],
            'data' => ['required', 'array'],
            'data.sdp' => ['nullable', 'string', 'max:100000'],
            'data.candidate' => ['nullable', 'string', 'max:2000'],
        ]);
        $me = $this->employee($request);
        $people = $call->participants()->get()->keyBy('employee_id');
        abort_unless($people->has($me->id) && $people->has((int) $validated['to']) && (int) $validated['to'] !== $me->id, 404);
        abort_if($call->ended_at !== null, 409, 'The call has ended.');

        // Taken from the request rather than the validated list, which drops
        // the other fields a browser needs on a connection candidate.
        $data = $request->input('data');

        // A session description must end with a line break, and the request middleware trims
        // trailing whitespace from every string, so it is put back (found by a real call test).
        if (isset($data['sdp']) && is_string($data['sdp'])) {
            $data['sdp'] = rtrim($data['sdp'])."\r\n";
        }

        $this->send(Employee::query()->findOrFail($validated['to']), $call, $validated['type'], $me, $data);

        return response()->json(['ok' => true]);
    }

    /**
     * Hang up or decline. The call ends for everyone once nobody is left to
     * talk to.
     */
    public function leave(Request $request, StaffCall $call): JsonResponse
    {
        $me = $this->employee($request);
        $mine = $call->participants()->where('employee_id', $me->id)->first();
        abort_if($mine === null, 404);

        if ($call->ended_at !== null || $mine->left_at !== null) {
            return response()->json(['ok' => true]);
        }

        $mine->update(['left_at' => now()]);
        $remaining = $call->participants()->whereNull('left_at')->get();
        $joined = $remaining->whereNotNull('joined_at')->count();
        // Over when one person (or nobody) could still be there, or the caller gave up first.
        $over = $remaining->count() < 2 || ($joined < 2 && ($call->answered_at !== null || $me->id === $call->caller_employee_id));

        if ($over) {
            $call->update(['ended_at' => now()]);
            $call->participants()->whereNotNull('joined_at')->whereNull('left_at')->update(['left_at' => now()]);
        }

        Employee::query()->whereIn('id', $remaining->map(fn (StaffCallParticipant $p): int => $p->employee_id))->get()
            ->each(fn (Employee $e) => $this->send($e, $call, $over ? 'end' : 'left', $me));

        return response()->json(['ok' => true]);
    }

    /**
     * @param  array<string, mixed>|null  $data
     */
    private function send(Employee $to, StaffCall $call, string $type, Employee $from, ?array $data = null): void
    {
        StaffCallSignal::dispatch((int) $to->admin_id, [
            'call' => $call->id,
            'type' => $type,
            'video' => $call->video,
            'from' => $from->id,
            'name' => $from->full_name,
            'data' => $data,
        ]);
    }

    private function employee(Request $request): Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->firstOrFail();
    }
}
