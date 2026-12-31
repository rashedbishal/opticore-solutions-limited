<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\Department;
use App\Models\Employee;
use App\Models\User;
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
            'employees' => Employee::query()->where('status', 'active')->orderBy('full_name')->get(['id', 'full_name as name']),
            'clients' => $this->canTarget() ? User::query()->whereNotNull('email_verified_at')->orderBy('name')->limit(2000)->get(['id', 'name']) : [],
            'can_target' => (bool) (auth('admin')->user()?->is_super_admin || auth('admin')->user()?->full_access),
            'announcements' => Announcement::query()->latest()->limit(30)->get()->map(fn (Announcement $a): array => [
                'id' => $a->id,
                'title' => $a->title,
                'body' => $a->body,
                'audience' => $this->audienceLabel($a),
                'sender' => $a->sender_name,
                'sent' => $a->created_at->toDateString(),
                'recipients' => $a->recipient_count,
                'reads' => $a->track_reads ? $this->announcements->readCount($a) : null,
            ])->all(),
        ]);
    }

    private function canTarget(): bool
    {
        $admin = auth('admin')->user();

        return (bool) ($admin?->is_super_admin || $admin?->full_access);
    }

    private function audienceLabel(Announcement $a): string
    {
        return match ($a->audience) {
            'all' => 'Everyone',
            'team_leaders' => 'All Team Leaders',
            'departments' => 'Departments: '.Department::query()->whereIn('id', $a->target_ids ?? [])->pluck('name')->implode(', '),
            'people' => count($a->target_ids ?? []).' chosen people',
            'clients' => 'All clients',
            'client_list' => count($a->target_ids ?? []).' chosen clients',
            default => Department::query()->whereKey($a->department_id)->value('name') ?? 'A department',
        };
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'body' => ['required', 'string', 'max:5000'],
            'audience' => ['required', 'in:all,department,departments,people,team_leaders,clients,client_list'],
            'department_id' => ['nullable', 'integer'],
            'target_ids' => ['nullable', 'array', 'max:500'],
            'target_ids.*' => ['integer'],
            'track_reads' => ['boolean'],
        ], [
            // (a title or message of only spaces counts as empty)
            'title.required' => 'Write a title.',
            'body.required' => 'Write a message.',
            'audience.required' => 'Choose who gets it.',
        ]);

        $sent = $this->announcements->post($request->user('admin'), $validated['title'], $validated['body'], $validated['audience'], $validated['department_id'] ?? null, (bool) ($validated['track_reads'] ?? false), $validated['target_ids'] ?? []);

        return back()->with('success', "Sent to {$sent->recipient_count} people.");
    }
}
