<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\ProjectTemplate;
use App\Models\Retainer;
use App\Models\ServiceOrder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Monthly retainers. Gated by the `invoices` permission key.
 */
class RetainerController extends Controller
{
    public function index(): Response
    {
        $companies = Company::query()->pluck('name', 'id');
        $orders = ServiceOrder::withoutGlobalScopes()->whereNull('cancelled_at')->latest()->limit(200)->get();

        return Inertia::render('Admin/Invoice/Retainers', [
            'retainers' => Retainer::query()->latest('id')->get()->map(fn (Retainer $r): array => [
                'id' => $r->id,
                'label' => $r->label,
                'company' => $companies[$r->company_id] ?? '',
                'amount' => $r->amount,
                'vat_amount' => $r->vat_amount,
                'starts_on' => $r->starts_on->toDateString(),
                'ends_on' => $r->ends_on?->toDateString(),
                'is_active' => $r->is_active,
                'last_period' => $r->last_period,
            ])->all(),
            'orders' => $orders->map(fn (ServiceOrder $o): array => ['id' => $o->id, 'name' => "{$o->reference} · ".($companies[$o->company_id] ?? '')])->all(),
            'templates' => ProjectTemplate::query()->where('is_active', true)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'service_order_id' => ['required', 'string'],
            'label' => ['required', 'string', 'max:120'],
            'amount' => ['required', 'numeric', 'gt:0', 'max:999999999'],
            'vat_amount' => ['nullable', 'numeric', 'min:0', 'max:999999999'],
            'project_template_id' => ['nullable', 'integer', 'exists:project_templates,id'],
            'starts_on' => ['required', 'date'],
            'ends_on' => ['nullable', 'date', 'after_or_equal:starts_on'],
        ]);
        $order = ServiceOrder::withoutGlobalScopes()->whereNull('cancelled_at')->findOrFail($validated['service_order_id']);

        Retainer::create(array_merge($validated, ['company_id' => $order->company_id, 'vat_amount' => $validated['vat_amount'] ?? 0]));

        return back()->with('success', 'Retainer added. A draft invoice is made on the 1st of each month.');
    }

    public function toggle(Retainer $retainer): RedirectResponse
    {
        $retainer->update(['is_active' => ! $retainer->is_active]);

        return back()->with('success', $retainer->is_active ? 'Switched on.' : 'Stopped.');
    }
}
