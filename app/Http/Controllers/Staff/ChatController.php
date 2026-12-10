<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\StaffCall;
use App\Models\StaffChatMessage;
use App\Models\StaffChatRoom;
use App\Support\Chat\StaffChat;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Inertia\Inertia;
use Inertia\Response;

class ChatController extends Controller
{
    public function __construct(private readonly StaffChat $chat) {}

    public function index(Request $request, ?StaffChatRoom $room = null): Response|RedirectResponse
    {
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        abort_if($room !== null && ! $this->chat->isMember($room, $employee), 404);

        $messages = collect();

        if ($room !== null) {
            $messages = $room->messages()->latest('id')->limit(100)->get()->reverse()->values();
            $messages->isNotEmpty() && $this->chat->markRead($room, $employee, $messages->last()->id);
        }

        $rooms = StaffChatRoom::query()->with('members')->whereHas('members', fn ($q) => $q->where('employees.id', $employee->id))
            ->orderByRaw('last_message_at desc nulls last')->orderByDesc('id')->get();
        $read = DB::connection('admin')->table('staff_chat_members')->where('employee_id', $employee->id)->pluck('last_read_message_id', 'staff_chat_room_id');

        return Inertia::render('Staff/Chat', [
            'me' => $employee->id,
            'is_team_leader' => $employee->isTeamLeader(),
            'rooms' => $rooms->map(fn (StaffChatRoom $r): array => [
                'id' => $r->id,
                'title' => $r->titleFor($employee->id),
                'unread' => $r->messages()->where('id', '>', $read[$r->id] ?? 0)->count(),
            ])->all(),
            'room' => $room === null ? null : [
                'id' => $room->id,
                'title' => $room->load('members')->titleFor($employee->id),
                'members' => $room->members->pluck('full_name')->all(),
                'member_ids' => $room->members->pluck('id')->all(),
                'is_group' => $room->is_group,
            ],
            'messages' => $messages->map(fn (StaffChatMessage $m): array => [
                'id' => $m->id,
                'mine' => $m->employee_id === $employee->id,
                'sender' => $m->sender_name,
                'body' => $m->body,
                'file' => $m->attachment_name,
                'at' => $m->created_at->timezone('Asia/Dhaka')->format('d M H:i'),
            ])->all(),
            'calls' => StaffCall::query()->where('caller_employee_id', $employee->id)->orWhere('callee_employee_id', $employee->id)->latest('id')->limit(10)->get()->map(function (StaffCall $c) use ($employee): array {
                $incoming = $c->callee_employee_id === $employee->id;
                $other = Employee::query()->withTrashed()->whereKey($incoming ? $c->caller_employee_id : $c->callee_employee_id)->value('full_name');
                $outcome = $c->answered_at === null ? ($incoming ? 'missed' : 'not answered') : ($c->ended_at === null ? 'answered' : (int) $c->answered_at->diffInMinutes($c->ended_at).' min');

                return ['id' => $c->id, 'text' => ($incoming ? "From {$other}" : "To {$other}").($c->video ? ' (video)' : '').", {$outcome}", 'at' => $c->created_at->timezone('Asia/Dhaka')->format('d M H:i')];
            })->all(),
            'colleagues' => Employee::query()->where('status', 'active')->where('id', '!=', $employee->id)->orderBy('full_name')->get()->map(fn (Employee $e): array => ['id' => $e->id, 'name' => $e->full_name, 'presence' => $e->presence()])->all(),
            'my_status' => $employee->presence_override,
        ]);
    }

    public function presence(Request $request): RedirectResponse
    {
        $validated = $request->validate(['status' => ['nullable', 'in:busy,away']]);

        Employee::query()->whereKey($this->employee($request)->id)->toBase()->update(['presence_override' => $validated['status'] ?? null]);

        return back();
    }

    public function direct(Request $request): RedirectResponse
    {
        $validated = $request->validate(['employee_id' => ['required', 'integer']]);
        $room = $this->chat->direct($this->employee($request), Employee::query()->findOrFail($validated['employee_id']));

        return redirect()->route('staff.chat', $room->id);
    }

    public function group(Request $request): RedirectResponse
    {
        $validated = $request->validate(['name' => ['required', 'string', 'max:80'], 'member_ids' => ['required', 'array'], 'member_ids.*' => ['integer']]);
        $room = $this->chat->group($this->employee($request), $validated['name'], $validated['member_ids']);

        return redirect()->route('staff.chat', $room->id);
    }

    public function send(Request $request, StaffChatRoom $room): RedirectResponse
    {
        $validated = $request->validate(['body' => ['required_without:file', 'nullable', 'string', 'max:5000'], 'file' => ['nullable', 'file', 'max:20480']]);
        $this->chat->send($room, $this->employee($request), (string) ($validated['body'] ?? ''), $request->file('file'));

        return back();
    }

    public function file(Request $request, StaffChatMessage $message): StreamedResponse
    {
        $room = StaffChatRoom::query()->findOrFail($message->staff_chat_room_id);
        abort_unless($this->chat->isMember($room, $this->employee($request)) && $message->attachment_path !== null && Storage::disk('local')->exists($message->attachment_path), 404);

        // Always a download, never shown in the page.
        return Storage::disk('local')->download($message->attachment_path, $message->attachment_name);
    }

    public function addMember(Request $request, StaffChatRoom $room): RedirectResponse
    {
        $validated = $request->validate(['employee_id' => ['required', 'integer']]);
        $this->chat->addMember($room, $this->employee($request), $validated['employee_id']);

        return back();
    }

    public function leave(Request $request, StaffChatRoom $room): RedirectResponse
    {
        $this->chat->leave($room, $this->employee($request));

        return redirect()->route('staff.chat');
    }

    private function employee(Request $request): Employee
    {
        return Employee::query()->where('admin_id', $request->user('admin')->getKey())->firstOrFail();
    }
}
