<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\Employee;
use App\Support\Announcements\Announcements;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * What an employee has been told, and a Team Leader's note to their department.
 */
class AnnouncementController extends Controller
{
    public function __construct(private readonly Announcements $announcements) {}

    public function index(Request $request): Response|RedirectResponse
    {
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->first();

        if ($employee === null) {
            return redirect()->route('admin.home');
        }

        $items = $this->announcements->forEmployee($employee);
        $items->each(fn (Announcement $a) => $this->announcements->markRead($a, $employee));

        return Inertia::render('Staff/Announcements', [
            'announcements' => $items->map(fn (Announcement $a): array => ['id' => $a->id, 'title' => $a->title, 'body' => $a->body, 'sender' => $a->sender_name, 'sent' => $a->created_at->toDateString()])->all(),
            'can_post_to_team' => $employee->isTeamLeader() && ! $request->user('admin')->canAccess('announcements'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate(['title' => ['required', 'string', 'max:160'], 'body' => ['required', 'string', 'max:5000']]);
        $employee = Employee::query()->where('admin_id', $request->user('admin')->getKey())->firstOrFail();

        $sent = $this->announcements->post($request->user('admin'), $validated['title'], $validated['body'], 'department', $employee->department_id, true);

        return back()->with('success', "Sent to {$sent->recipient_count} people in your department.");
    }
}
