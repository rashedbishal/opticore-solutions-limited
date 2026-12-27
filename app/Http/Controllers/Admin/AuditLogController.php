<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Who changed what, and when. Super Admins and the mother admin only, read
 * only. Records live in two databases, so the screen shows one at a time.
 */
class AuditLogController extends Controller
{
    public function index(Request $request): Response
    {
        $admin = $request->user('admin');
        abort_unless($admin->isMotherAdmin() || $admin->full_access, 403);

        $filters = $request->validate([
            'area' => ['nullable', 'in:staff,business,meal'],
            'who' => ['nullable', 'string', 'max:80'],
            'what' => ['nullable', 'string', 'max:80'],
            'on' => ['nullable', 'date'],
        ]);
        $area = $filters['area'] ?? 'business';
        $like = fn (string $value): string => '%'.addcslashes($value, '%_\\').'%';

        $page = AuditLog::on(['staff' => 'admin', 'meal' => 'meal'][$area] ?? 'pgsql')
            ->when($filters['who'] ?? null, fn ($q, $who) => $q->where('actor_name', 'ilike', $like($who)))
            ->when($filters['what'] ?? null, fn ($q, $what) => $q->where('auditable_type', 'ilike', $like($what)))
            ->when($filters['on'] ?? null, fn ($q, $on) => $q->whereDate('occurred_at', $on))
            ->orderByDesc('occurred_at')->orderByDesc('id')
            ->simplePaginate(50)->withQueryString();

        return Inertia::render('Admin/AuditLog/Index', [
            'filters' => ['area' => $area, 'who' => $filters['who'] ?? '', 'what' => $filters['what'] ?? '', 'on' => $filters['on'] ?? ''],
            'entries' => collect($page->items())->map(fn (AuditLog $log): array => [
                'id' => $log->id,
                'at' => $log->occurred_at->timezone('Asia/Dhaka')->format('d M Y H:i'),
                'who' => $log->actor_name ?? 'System',
                'action' => $log->action,
                'reason' => $log->reason,
                'record' => class_basename($log->auditable_type).' #'.Str::limit($log->auditable_id, 10, '…'),
                'changes' => collect($log->new_values ?? $log->old_values ?? [])->keys()->map(fn ($key): array => [
                    'field' => (string) $key,
                    'from' => Str::limit((string) json_encode($log->old_values[$key] ?? null), 400),
                    'to' => Str::limit((string) json_encode($log->new_values[$key] ?? null), 400),
                ])->values()->all(),
            ])->all(),
            'previous' => $page->previousPageUrl(),
            'next' => $page->nextPageUrl(),
        ]);
    }
}
