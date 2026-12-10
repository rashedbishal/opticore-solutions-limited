<?php

namespace App\Support\Chat;

use App\Events\StaffChatMessageSent;
use App\Models\Employee;
use App\Models\StaffChatMessage;
use App\Models\StaffChatRoom;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Staff chat. Anyone can message a colleague one to one; only a Team Leader
 * opens a group (INT-03). Only members can read or write a room here.
 */
class StaffChat
{
    public function direct(Employee $from, Employee $to): StaffChatRoom
    {
        if ($from->id === $to->id || $to->status !== 'active') {
            throw ValidationException::withMessages(['employee_id' => 'Choose a colleague.']);
        }

        $existing = StaffChatRoom::query()->where('is_group', false)
            ->whereHas('members', fn ($q) => $q->where('employees.id', $from->id))
            ->whereHas('members', fn ($q) => $q->where('employees.id', $to->id))
            ->first();

        return $existing ?? $this->create($from, null, false, [$from->id, $to->id]);
    }

    /**
     * @param  array<int, int>  $memberIds
     */
    public function group(Employee $by, string $name, array $memberIds): StaffChatRoom
    {
        if (! $by->isTeamLeader()) {
            throw ValidationException::withMessages(['name' => 'Only a Team Leader can start a group.']);
        }

        $ids = Employee::query()->whereIn('id', $memberIds)->where('status', 'active')->pluck('id')->push($by->id)->unique()->values()->all();

        if (count($ids) < 2) {
            throw ValidationException::withMessages(['member_ids' => 'Add at least one colleague.']);
        }

        return $this->create($by, $name, true, $ids);
    }

    /**
     * A Team Leader in the group adds colleagues.
     */
    public function addMember(StaffChatRoom $room, Employee $by, int $employeeId): void
    {
        abort_unless($room->is_group && $this->isMember($room, $by), 404);

        if (! $by->isTeamLeader()) {
            throw ValidationException::withMessages(['employee_id' => 'Only a Team Leader can add people.']);
        }

        $person = Employee::query()->where('status', 'active')->find($employeeId)
            ?? throw ValidationException::withMessages(['employee_id' => 'Choose an active colleague.']);

        // Someone new starts with nothing unread, but can scroll back.
        $room->members()->syncWithoutDetaching([$person->id => ['last_read_message_id' => (int) $room->messages()->max('id')]]);
    }

    public function leave(StaffChatRoom $room, Employee $employee): void
    {
        abort_unless($room->is_group && $this->isMember($room, $employee), 404);

        $room->members()->detach($employee->id);
    }

    public function isMember(StaffChatRoom $room, Employee $employee): bool
    {
        return $room->members()->where('employees.id', $employee->id)->exists();
    }

    public function send(StaffChatRoom $room, Employee $from, string $body, ?UploadedFile $file = null): StaffChatMessage
    {
        abort_unless($this->isMember($room, $from), 404);

        $path = $file?->store("staff-chat/{$room->id}", 'local');
        $name = $file?->getClientOriginalName();

        $message = DB::connection('admin')->transaction(function () use ($room, $from, $body, $path, $name): StaffChatMessage {
            /** @var StaffChatMessage $message */
            $message = $room->messages()->create(['employee_id' => $from->id, 'sender_name' => $from->full_name, 'body' => $body, 'attachment_path' => $path, 'attachment_name' => $name]);
            $room->update(['last_message_at' => now()]);
            $this->markRead($room, $from, $message->id);

            return $message;
        });

        // A broken real-time server must not lose the message; screens also poll.
        rescue(fn () => StaffChatMessageSent::dispatch($room->id));

        return $message;
    }

    public function markRead(StaffChatRoom $room, Employee $employee, int $upToMessageId): void
    {
        DB::connection('admin')->table('staff_chat_members')
            ->where('staff_chat_room_id', $room->id)->where('employee_id', $employee->id)
            ->where('last_read_message_id', '<', $upToMessageId)
            ->update(['last_read_message_id' => $upToMessageId, 'updated_at' => now()]);
    }

    /**
     * @param  array<int, int>  $memberIds
     */
    private function create(Employee $by, ?string $name, bool $isGroup, array $memberIds): StaffChatRoom
    {
        return DB::connection('admin')->transaction(function () use ($by, $name, $isGroup, $memberIds): StaffChatRoom {
            $room = StaffChatRoom::create(['name' => $name, 'is_group' => $isGroup, 'created_by_employee_id' => $by->id]);
            $room->members()->attach($memberIds);

            return $room;
        });
    }
}
