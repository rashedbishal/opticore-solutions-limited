<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Support\Audit\AuditLogger;
use App\Support\EmergencyControls;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Emergency controls. Mother admin only, enforced here and by the middleware.
 */
class EmergencyController extends Controller
{
    private const SWITCHES = [
        'client_portal' => EmergencyControls::CLIENT_PORTAL_OFF,
        'client_chat' => EmergencyControls::CLIENT_CHAT_OFF,
        'registration' => EmergencyControls::REGISTRATION_PAUSED,
        'orders' => EmergencyControls::ORDERS_PAUSED,
    ];

    public function index(Request $request): Response
    {
        $this->onlyMotherAdmin($request);

        return Inertia::render('Admin/Emergency/Index', [
            'switches' => array_map(fn (string $key): bool => EmergencyControls::on($key), self::SWITCHES),
            // one joined read of the four values shown, not a model for each person and their account
            'employees' => Employee::query()->whereIn('employees.status', ['active', 'offboarding'])
                ->leftJoin('admins', 'admins.id', '=', 'employees.admin_id')->orderBy('employees.full_name')->toBase()
                ->get(['employees.id', 'employees.full_name', 'admins.disabled_at', 'admins.suspension_reason'])
                ->map(fn (object $e): array => ['id' => $e->id, 'name' => $e->full_name, 'suspended' => $e->disabled_at !== null, 'reason' => $e->suspension_reason])->all(),
        ]);
    }

    public function toggle(Request $request): RedirectResponse
    {
        $this->onlyMotherAdmin($request);
        $validated = $request->validate(['switch' => ['required', 'in:client_portal,client_chat,registration,orders'], 'on' => ['required', 'boolean'], 'reason' => ['required', 'string', 'max:255']]);

        EmergencyControls::set(self::SWITCHES[$validated['switch']], (bool) $validated['on'], trim($validated['reason']));

        return back()->with('success', $validated['on'] ? 'Switched on. It stays on until you turn it off again.' : 'Back on.');
    }

    public function suspend(Request $request): RedirectResponse
    {
        $this->onlyMotherAdmin($request);
        $validated = $request->validate(['employee_ids' => ['required', 'array', 'min:1'], 'employee_ids.*' => ['integer'], 'reason' => ['required', 'string', 'max:255']]);

        $count = 0;

        foreach (Employee::query()->whereIn('id', $validated['employee_ids'])->with('account')->get() as $employee) {
            $account = $employee->account;

            if ($account === null || $account->disabled_at !== null || $account->isMotherAdmin()) {
                continue;
            }

            $account->forceFill(['disabled_at' => now(), 'suspension_reason' => $validated['reason'], 'emergency_suspended' => true, 'remember_token' => null])->save();
            $account->tokens()->delete();
            app(AuditLogger::class)->record($account, 'suspended', [], ['disabled_at' => now()->toDateTimeString()], $validated['reason']);
            $count++;
        }

        return back()->with('success', "Suspended {$count} account(s).");
    }

    public function restore(Request $request, Employee $employee): RedirectResponse
    {
        $this->onlyMotherAdmin($request);
        $account = $employee->account;

        // Only a suspension can be lifted; someone who has left stays blocked.
        abort_if($account === null || $account->suspension_reason === null || $employee->status === 'former', 422);

        $reason = $account->suspension_reason;
        $account->forceFill(['disabled_at' => null, 'suspension_reason' => null, 'emergency_suspended' => false])->save();
        app(AuditLogger::class)->record($account, 'reinstated', ['suspension_reason' => $reason], [], 'Login restored from the emergency controls');

        return back()->with('success', 'Login restored.');
    }

    private function onlyMotherAdmin(Request $request): void
    {
        abort_unless($request->user('admin')?->isMotherAdmin(), 403);
    }
}
