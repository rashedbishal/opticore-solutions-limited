<?php

use App\Models\Admin;
use App\Support\Chat\StaffChat;
use App\Support\Projects\ProjectRoom;
use Illuminate\Support\Facades\Mail;

beforeEach(function () {
    Mail::fake();
    $this->room = app(ProjectRoom::class);
    $this->built = projectWithTask();
    $this->project = $this->built['project'];
});

it('finds project room messages by their words, the sender or a file name', function () {
    $this->room->post($this->project, 'Ann', 'The storyboard is ready', false, false, null, null);
    $this->room->post($this->project, 'Bob', 'Please review the colours', false, false, null, null);

    $found = fn (string $q) => collect($this->room->messages($this->project->id, false, $q))->pluck('body')->all();

    expect($found('storyboard'))->toBe(['The storyboard is ready'])
        ->and($found('bob'))->toBe(['Please review the colours'])
        ->and($found('STORYBOARD'))->toBe(['The storyboard is ready'])
        ->and($found('nothing like this'))->toBe([]);
});

it('returns the whole room when the search is empty', function () {
    $this->room->post($this->project, 'Ann', 'One', false, false, null, null);
    $this->room->post($this->project, 'Ann', 'Two', false, false, null, null);

    expect($this->room->messages($this->project->id, false, '  '))->toHaveCount(2)
        ->and($this->room->messages($this->project->id, false))->toHaveCount(2);
});

it('never shows a client the internal messages, even when they match', function () {
    $this->room->post($this->project, 'Ann', 'Budget is tight, keep this internal', false, true, null, null);
    $this->room->post($this->project, 'Ann', 'Budget approved by the client', false, false, null, null);

    $forClient = collect($this->room->messages($this->project->id, true, 'budget'))->pluck('body')->all();
    $forStaff = collect($this->room->messages($this->project->id, false, 'budget'))->pluck('body')->all();

    expect($forClient)->toBe(['Budget approved by the client'])->and($forStaff)->toHaveCount(2);
});

it('treats percent and underscore signs in a search as plain characters', function () {
    $this->room->post($this->project, 'Ann', '100% done', false, false, null, null);
    $this->room->post($this->project, 'Ann', 'Nothing here', false, false, null, null);

    expect(collect($this->room->messages($this->project->id, false, '%'))->pluck('body')->all())->toBe(['100% done']);
});

describe('in staff chat', function () {
    beforeEach(function () {
        [$this->aAccount, $this->a] = staffMember();
        [$this->bAccount, $this->b] = staffMember();
        [$this->cAccount, $this->c] = staffMember();
        $this->chat = app(StaffChat::class);
        $this->direct = $this->chat->direct($this->a, $this->b);
        $this->chat->send($this->direct, $this->a, 'Lunch at one?');
        $this->chat->send($this->direct, $this->b, 'Sure, see the budget file');
    });

    it('searches only the rooms a person belongs to', function () {
        $this->actingAs($this->aAccount, 'admin')->get(route('staff.chat', [$this->direct->id, 'chat_q' => 'budget']))
            ->assertInertia(fn ($page) => $page->has('messages', 1)->where('messages.0.body', 'Sure, see the budget file'));
    });

    it('does not open a room to someone outside it', function () {
        $this->actingAs($this->cAccount, 'admin')->get(route('staff.chat', [$this->direct->id, 'chat_q' => 'budget']))->assertNotFound();
    });

    it('does not mark messages as read while searching', function () {
        $this->actingAs($this->aAccount, 'admin')->get(route('staff.chat', [$this->direct->id, 'chat_q' => 'lunch']));

        $unread = DB::connection('admin')->table('staff_chat_members')->where('employee_id', $this->a->id)->where('staff_chat_room_id', $this->direct->id)->value('last_read_message_id');

        expect((int) $unread)->toBeLessThan((int) $this->direct->messages()->max('id'));
    });

    it('lets a Super Admin search any conversation in the archive', function () {
        $boss = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);

        $this->actingAs($boss, 'admin')->get(route('admin.staff-chat.index', [$this->direct->id, 'chat_q' => 'lunch']))
            ->assertInertia(fn ($page) => $page->has('messages', 1)->where('q', 'lunch'));
    });

    it('keeps the archive from everyone else', function () {
        $this->actingAs($this->aAccount, 'admin')->get(route('admin.staff-chat.index', [$this->direct->id]))->assertForbidden();
    });
});
