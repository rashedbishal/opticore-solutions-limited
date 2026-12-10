<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Support\Security\Sessions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Each person sees their own sign-ins; Super Admins see everyone's (SEC-06).
 */
class SessionsController extends Controller
{
    public function index(Request $request): Response
    {
        $admin = $request->user('admin');
        $current = hash('sha256', (string) $request->session()->get(Sessions::KEY));
        $names = Admin::query()->pluck('name', 'id');

        return Inertia::render('Security/Sessions', [
            'sessions' => DB::connection('admin')->table('admin_sessions')->whereNull('ended_at')->where('last_seen_at', '>=', now()->subDays(14))
                ->when(! $this->isSuper($admin), fn ($q) => $q->where('admin_id', $admin->getKey()))
                ->orderByDesc('last_seen_at')->limit(100)->get()->map(fn ($s): array => [
                    'id' => $s->id,
                    'who' => $names[$s->admin_id] ?? '?',
                    'device' => $s->user_agent,
                    'ip' => $s->ip_address,
                    'last' => Carbon::parse($s->last_seen_at)->timezone('Asia/Dhaka')->format('d M H:i'),
                    'current' => $s->token_hash === $current,
                ])->all(),
        ]);
    }

    public function end(Request $request, int $session): RedirectResponse
    {
        $admin = $request->user('admin');

        DB::connection('admin')->table('admin_sessions')->where('id', $session)
            ->when(! $this->isSuper($admin), fn ($q) => $q->where('admin_id', $admin->getKey()))
            ->update(['ended_at' => now()]);

        return back()->with('success', 'That sign-in is ended.');
    }

    private function isSuper(Admin $admin): bool
    {
        return $admin->isMotherAdmin() || $admin->full_access;
    }
}
