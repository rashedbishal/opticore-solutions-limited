<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\AutomationRule;
use App\Support\AdminPermissions;
use App\Support\Automation\Automation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Automation rules. Gated by `automation`; switching a rule on needs a Super Admin.
 */
class AutomationController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('Admin/Automation/Index', [
            'rules' => AutomationRule::query()->orderBy('name')->get(['id', 'name', 'trigger', 'threshold', 'notify', 'status']),
            'triggers' => collect(Automation::TRIGGERS)->map(fn (array $t, string $key): array => ['key' => $key, 'label' => $t[0], 'unit' => $t[1]])->values()->all(),
            'targets' => [
                ['key' => 'super_admins', 'label' => 'Super Admins'],
                ['key' => 'permission:invoices', 'label' => 'People who handle invoices'],
                ['key' => 'permission:order-requests', 'label' => 'Counselors'],
                ['key' => 'permission:expenses', 'label' => 'People who handle expenses'],
                ['key' => 'permission:projects', 'label' => 'People who handle projects'],
            ],
            'stopped' => Automation::stopped(),
            'is_super' => $this->isSuper($request->user('admin')),
            'log' => DB::table('automation_log')->join('automation_rules', 'automation_rules.id', '=', 'automation_log.automation_rule_id')
                ->orderByDesc('automation_log.id')->limit(50)->get(['automation_log.id', 'automation_rules.name', 'automation_log.summary', 'automation_log.ran_at']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'trigger' => ['required', Rule::in(array_keys(Automation::TRIGGERS))],
            'threshold' => ['required', 'integer', 'min:0', 'max:10000'],
            'notify' => ['required', 'string', Rule::in(['super_admins', ...array_map(fn (string $k): string => "permission:{$k}", AdminPermissions::keys())])],
        ]);

        AutomationRule::create($validated + ['status' => 'draft', 'created_by_name' => $request->user('admin')->name]);

        return back()->with('success', 'Saved. A Super Admin must switch it on.');
    }

    public function status(Request $request, AutomationRule $rule): RedirectResponse
    {
        $validated = $request->validate(['status' => ['required', 'in:active,paused']]);

        // Anyone with access may pause; only a Super Admin may start.
        abort_unless($validated['status'] === 'paused' || $this->isSuper($request->user('admin')), 403);

        $rule->update($validated + ($validated['status'] === 'active' ? ['approved_by_name' => $request->user('admin')->name] : []));

        return back();
    }

    public function destroy(AutomationRule $rule): RedirectResponse
    {
        $rule->delete();

        return back();
    }

    public function stop(Request $request): RedirectResponse
    {
        $validated = $request->validate(['stopped' => ['required', 'boolean']]);
        abort_unless($validated['stopped'] || $this->isSuper($request->user('admin')), 403);

        Automation::setStopped((bool) $validated['stopped']);

        return back()->with('success', $validated['stopped'] ? 'All rules are stopped.' : 'Rules are running again.');
    }

    private function isSuper(Admin $admin): bool
    {
        return $admin->isMotherAdmin() || $admin->full_access;
    }
}
