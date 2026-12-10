<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\Department;
use App\Support\Announcements\Announcements;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff announcements from the admin side. Gated by the `announcements` key.
 */
class AnnouncementController extends Controller
{
    public function __construct(private readonly Announcements $announcements) {}

    public function index(): Response
    {
        return Inertia::render('Admin/Announcements/Index', [
            'departments' => Department::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
            'announcements' => Announcement::query()->latest()->limit(30)->get()->map(fn (Announcement $a): array => [
                'id' => $a->id,
                'title' => $a->title,
                'body' => $a->body,
                'audience' => $a->audience === 'all' ? 'Everyone' : (Department::query()->whereKey($a->department_id)->value('name') ?? 'A department'),
                'sender' => $a->sender_name,
                'sent' => $a->created_at->toDateString(),
                'recipients' => $a->recipient_count,
                'reads' => $a->track_reads ? $this->announcements->readCount($a) : null,
            ])->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'body' => ['required', 'string', 'max:5000'],
            'audience' => ['required', 'in:all,department'],
            'department_id' => ['nullable', 'integer'],
            'track_reads' => ['boolean'],
        ]);

        $sent = $this->announcements->post($request->user('admin'), $validated['title'], $validated['body'], $validated['audience'], $validated['department_id'] ?? null, (bool) ($validated['track_reads'] ?? false));

        return back()->with('success', "Sent to {$sent->recipient_count} people.");
    }
}
