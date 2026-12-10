<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * What the signed-in person themselves did (HR-25). Their own actions only,
 * and only what was done and to which kind of record, not the values.
 */
class ActivityController extends Controller
{
    public function index(Request $request): Response
    {
        $id = $request->user('admin')->getKey();
        $rows = collect(['pgsql', 'admin'])
            ->flatMap(fn (string $connection) => AuditLog::on($connection)->where('actor_type', 'admin')->where('actor_id', $id)->orderByDesc('occurred_at')->limit(60)->get())
            ->sortByDesc('occurred_at')->take(60)->values();

        return Inertia::render('Staff/Activity', [
            'entries' => $rows->map(fn (AuditLog $log): array => [
                'id' => $log->id,
                'at' => $log->occurred_at->timezone('Asia/Dhaka')->format('d M Y H:i'),
                'text' => ucfirst($log->action).' '.str(class_basename($log->auditable_type))->headline()->lower(),
            ])->all(),
        ]);
    }
}
