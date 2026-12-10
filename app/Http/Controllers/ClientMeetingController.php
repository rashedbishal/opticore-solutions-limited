<?php

namespace App\Http\Controllers;

use App\Models\Meeting;
use App\Models\MeetingAttendee;
use App\Support\Meetings\Meetings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Meetings a client was invited to. Staff notes and action items are internal.
 */
class ClientMeetingController extends Controller
{
    public function index(Request $request): Response
    {
        $mine = MeetingAttendee::query()->where('user_id', $request->user()->id)->pluck('response', 'meeting_id');

        return Inertia::render('Meetings/Index', [
            'meetings' => Meeting::query()->whereIn('id', $mine->keys())->where('starts_at', '>=', now()->subWeek())->orderBy('starts_at')->get()->map(fn (Meeting $m): array => [
                'id' => $m->id,
                'title' => $m->title,
                'agenda' => $m->agenda,
                'when' => $m->starts_at->copy()->timezone(Meetings::TIMEZONE)->format('D d M Y, H:i'),
                'duration' => $m->duration_minutes,
                'location' => $m->location,
                'link' => $m->link,
                'status' => $m->status,
                'response' => $mine[$m->id],
            ])->all(),
        ]);
    }

    public function respond(Request $request, Meeting $meeting): RedirectResponse
    {
        $validated = $request->validate(['response' => ['required', 'in:yes,no']]);
        $attendee = MeetingAttendee::query()->where('meeting_id', $meeting->id)->where('user_id', $request->user()->id)->firstOrFail();

        $attendee->update(['response' => $validated['response']]);

        return back();
    }
}
