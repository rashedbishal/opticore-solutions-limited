<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\StaffNotice;
use App\Support\Security\PublicHost;
use Closure;
use Illuminate\Http\JsonResponse;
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
            'pushKey' => config('webpush.vapid.public_key'),
        ]);
    }

    /**
     * Let this browser receive the alerts as notifications.
     */
    public function subscribe(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'url:https', 'max:500', function (string $attribute, mixed $value, Closure $fail): void {
                // The server calls this address itself, so it must not point back into our own network.
                if (app(PublicHost::class)->check((string) parse_url((string) $value, PHP_URL_HOST)) !== PublicHost::PUBLIC) {
                    $fail('That is not a notification address.');
                }
            }],
            'keys.p256dh' => ['required', 'string', 'max:255'],
            'keys.auth' => ['required', 'string', 'max:255'],
            'content_encoding' => ['nullable', 'in:aes128gcm,aesgcm'],
        ]);

        $request->user('admin')->updatePushSubscription($validated['endpoint'], $validated['keys']['p256dh'], $validated['keys']['auth'], $validated['content_encoding'] ?? 'aes128gcm');

        return response()->json(['data' => ['ok' => true]]);
    }

    public function preference(Request $request): RedirectResponse
    {
        $validated = $request->validate(['digest' => ['required', 'boolean']]);

        $request->user('admin')->forceFill(['email_digest' => $validated['digest']])->save();

        return back()->with('success', $validated['digest'] ? 'You will get one email a day.' : 'You will get each email as it happens.');
    }
}
