<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Company;
use App\Models\Employee;
use App\Models\Expense;
use App\Models\Invoice;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\Service;
use App\Models\ServiceOrder;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The change history of one record, view only (AUD-11). Super Admins and the
 * mother admin only, like the full audit log.
 */
class RecordHistoryController extends Controller
{
    /** @var array<string, array{0: class-string, 1: string}> short name => [model, connection] */
    private const TYPES = [
        'invoice' => [Invoice::class, 'pgsql'],
        'quotation' => [Quotation::class, 'pgsql'],
        'order' => [ServiceOrder::class, 'pgsql'],
        'project' => [Project::class, 'pgsql'],
        'company' => [Company::class, 'pgsql'],
        'service' => [Service::class, 'pgsql'],
        'expense' => [Expense::class, 'pgsql'],
        'employee' => [Employee::class, 'admin'],
        'admin' => [Admin::class, 'admin'],
    ];

    public function show(Request $request, string $type, string $id): Response
    {
        $admin = $request->user('admin');
        abort_unless($admin->isMotherAdmin() || $admin->full_access, 403);
        abort_unless(isset(self::TYPES[$type]), 404);

        [$model, $connection] = self::TYPES[$type];

        return Inertia::render('Admin/AuditLog/Record', [
            'title' => Str::headline($type),
            'entries' => AuditLog::on($connection)->where('auditable_type', (new $model)->getMorphClass())->where('auditable_id', $id)
                ->orderByDesc('occurred_at')->orderByDesc('id')->limit(200)->get()->map(fn (AuditLog $log): array => [
                    'id' => $log->id,
                    'at' => $log->occurred_at->timezone('Asia/Dhaka')->format('d M Y H:i'),
                    'who' => $log->actor_name ?? 'System',
                    'action' => $log->action,
                    'reason' => $log->reason,
                    'changes' => collect($log->new_values ?? $log->old_values ?? [])->keys()->map(fn ($key): array => [
                        'field' => (string) $key,
                        'from' => Str::limit((string) json_encode($log->old_values[$key] ?? null), 400),
                        'to' => Str::limit((string) json_encode($log->new_values[$key] ?? null), 400),
                    ])->values()->all(),
                ])->all(),
        ]);
    }
}
