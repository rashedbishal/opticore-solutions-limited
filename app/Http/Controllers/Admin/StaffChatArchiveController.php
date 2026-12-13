<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\StaffChatMessage;
use App\Models\StaffChatRoom;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Super Admins and the mother admin may read every staff conversation (INT-02).
 * Read only.
 */
class StaffChatArchiveController extends Controller
{
    public function index(Request $request, ?StaffChatRoom $room = null): Response
    {
        $admin = $request->user('admin');
        abort_unless($admin->isMotherAdmin() || $admin->full_access, 403);

        return Inertia::render('Admin/StaffChat/Index', [
            'rooms' => StaffChatRoom::query()->with('members')->orderByRaw('last_message_at desc nulls last')->limit(200)->get()->map(fn (StaffChatRoom $r): array => [
                'id' => $r->id,
                'title' => $r->name ?? $r->members->pluck('full_name')->join(' and '),
            ])->all(),
            'messages' => $room === null ? [] : $room->messages()->when(trim((string) $request->query('chat_q', '')) !== '', fn ($w) => $w->where(fn ($x) => $x->where('body', 'ilike', '%'.addcslashes(trim((string) $request->query('chat_q')), '%_\\').'%')->orWhere('sender_name', 'ilike', '%'.addcslashes(trim((string) $request->query('chat_q')), '%_\\').'%')))->latest('id')->limit(300)->get()->reverse()->values()->map(fn (StaffChatMessage $m): array => [
                'id' => $m->id,
                'sender' => $m->sender_name,
                'body' => trim($m->body.($m->attachment_name ? " [file: {$m->attachment_name}]" : '')),
                'at' => $m->created_at->timezone('Asia/Dhaka')->format('d M Y H:i'),
            ])->all(),
            'selected' => $room?->id,
            'q' => (string) $request->query('chat_q', ''),
        ]);
    }
}
