<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\StaffNotice;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The signed-in staff member's own alerts.
 */
class AlertController extends Controller
{
    public function index(Request $request): Response
    {
        $admin = $request->user('admin');
        $notices = StaffNotice::query()->where('admin_id', $admin->getKey())->latest('id')->limit(60)->get();

        StaffNotice::query()->where('admin_id', $admin->getKey())->whereNull('read_at')->update(['read_at' => now()]);

        return Inertia::render('Staff/Alerts', [
            'alerts' => $notices->map(fn (StaffNotice $n): array => [
                'id' => $n->id,
                'title' => $n->title,
                'body' => $n->body,
                'url' => $n->url,
                'new' => $n->read_at === null,
                'at' => $n->created_at->timezone('Asia/Dhaka')->format('d M H:i'),
            ])->all(),
            'digest' => (bool) $admin->email_digest,
        ]);
    }

    public function preference(Request $request): RedirectResponse
    {
        $validated = $request->validate(['digest' => ['required', 'boolean']]);

        $request->user('admin')->forceFill(['email_digest' => $validated['digest']])->save();

        return back()->with('success', $validated['digest'] ? 'You will get one email a day.' : 'You will get each email as it happens.');
    }
}
