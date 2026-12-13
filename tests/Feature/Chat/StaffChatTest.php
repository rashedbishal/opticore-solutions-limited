<?php

use App\Support\Chat\StaffChat;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

beforeEach(function () {
    Storage::fake('local');
    Event::fake();
    $this->chat = app(StaffChat::class);
    $this->department = insertRow('departments');
    [$this->leaderAccount, $this->leader] = staffMember(departmentId: $this->department);
    DB::connection('admin')->table('departments')->where('id', $this->department)->update(['team_leader_employee_id' => $this->leader->id]);
    [$this->aAccount, $this->a] = staffMember(departmentId: $this->department);
    [$this->bAccount, $this->b] = staffMember(departmentId: $this->department);
    [$this->cAccount, $this->c] = staffMember();
});

describe('private chats', function () {
    it('opens one room for two people and reuses it from either side', function () {
        $first = $this->chat->direct($this->a, $this->b);
        $again = $this->chat->direct($this->b, $this->a);

        expect($again->id)->toBe($first->id)->and($first->is_group)->toBeFalse()->and($first->members)->toHaveCount(2);
    });

    it('refuses a chat with yourself or with someone who has left', function () {
        expect(fn () => $this->chat->direct($this->a, $this->a))->toThrow(ValidationException::class);

        DB::connection('admin')->table('employees')->where('id', $this->b->id)->update(['status' => 'former']);

        expect(fn () => $this->chat->direct($this->a, $this->b->refresh()))->toThrow(ValidationException::class);
    });
});

describe('groups', function () {
    it('are started by a Team Leader only, and always include them', function () {
        expect(fn () => $this->chat->group($this->a, 'Team', [$this->b->id]))->toThrow(ValidationException::class);

        $room = $this->chat->group($this->leader, 'Design team', [$this->a->id, $this->b->id]);

        expect($room->is_group)->toBeTrue()->and($room->members->pluck('id')->sort()->values()->all())->toBe(collect([$this->leader->id, $this->a->id, $this->b->id])->sort()->values()->all());
    });

    it('needs at least one other person and leaves out people who have gone', function () {
        DB::connection('admin')->table('employees')->where('id', $this->a->id)->update(['status' => 'former']);

        expect(fn () => $this->chat->group($this->leader, 'Alone', [$this->a->id]))->toThrow(ValidationException::class);
    });

    it('lets a Team Leader in the group add people, who start with nothing unread', function () {
        $room = $this->chat->group($this->leader, 'Team', [$this->a->id]);
        $this->chat->send($room, $this->leader, 'Welcome');

        $this->chat->addMember($room, $this->leader, $this->c->id);

        expect($this->chat->isMember($room, $this->c))->toBeTrue()
            ->and((int) DB::connection('admin')->table('staff_chat_members')->where('employee_id', $this->c->id)->value('last_read_message_id'))->toBe((int) $room->messages()->max('id'));
    });

    it('does not let an ordinary member add people, or add to a private chat', function () {
        $room = $this->chat->group($this->leader, 'Team', [$this->a->id]);
        $direct = $this->chat->direct($this->a, $this->b);

        expect(fn () => $this->chat->addMember($room, $this->a, $this->c->id))->toThrow(ValidationException::class)
            ->and(fn () => $this->chat->addMember($direct, $this->leader, $this->c->id))->toThrow(HttpException::class);
    });

    it('can be left, but a private chat cannot', function () {
        $room = $this->chat->group($this->leader, 'Team', [$this->a->id]);
        $direct = $this->chat->direct($this->a, $this->b);

        $this->chat->leave($room, $this->a);

        expect($this->chat->isMember($room, $this->a))->toBeFalse()->and(fn () => $this->chat->leave($direct, $this->a))->toThrow(HttpException::class);
    });
});

describe('messages', function () {
    beforeEach(fn () => $this->room = $this->chat->direct($this->a, $this->b));

    it('are written by members only', function () {
        $this->chat->send($this->room, $this->c, 'let me in');
    })->throws(HttpException::class);

    it('keep the sender, the time of the last one, and count as read for the sender', function () {
        $message = $this->chat->send($this->room, $this->a, 'Hello');

        expect($message->sender_name)->toBe($this->a->full_name)->and($this->room->refresh()->last_message_at)->not->toBeNull()
            ->and((int) DB::connection('admin')->table('staff_chat_members')->where('employee_id', $this->a->id)->value('last_read_message_id'))->toBe($message->id)
            ->and((int) DB::connection('admin')->table('staff_chat_members')->where('employee_id', $this->b->id)->value('last_read_message_id'))->toBe(0);
    });

    it('can carry a file, stored privately', function () {
        $message = $this->chat->send($this->room, $this->a, 'See this', UploadedFile::fake()->create('brief.pdf', 20, 'application/pdf'));

        Storage::disk('local')->assertExists($message->attachment_path);
        expect($message->attachment_name)->toBe('brief.pdf');
    });

    it('move the read marker forward only', function () {
        $one = $this->chat->send($this->room, $this->a, 'One');
        $two = $this->chat->send($this->room, $this->a, 'Two');

        $this->chat->markRead($this->room, $this->b, $two->id);
        $this->chat->markRead($this->room, $this->b, $one->id);

        expect((int) DB::connection('admin')->table('staff_chat_members')->where('employee_id', $this->b->id)->value('last_read_message_id'))->toBe($two->id);
    });
});

describe('files through the screen', function () {
    it('are downloaded by members only', function () {
        $room = $this->chat->direct($this->a, $this->b);
        $message = $this->chat->send($room, $this->a, 'x', UploadedFile::fake()->create('brief.pdf', 20, 'application/pdf'));

        $this->actingAs($this->cAccount, 'admin')->get(route('staff.chat.file', $message->id))->assertNotFound();
    });

    it('are downloaded by a member', function () {
        $room = $this->chat->direct($this->a, $this->b);
        $message = $this->chat->send($room, $this->a, 'x', UploadedFile::fake()->create('brief.pdf', 20, 'application/pdf'));

        $this->actingAs($this->bAccount, 'admin')->get(route('staff.chat.file', $message->id))->assertOk()->assertDownload('brief.pdf');
    });
});
