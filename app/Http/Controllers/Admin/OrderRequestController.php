<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Support\Orders\OrderFileDownload;
use App\Support\Orders\OrderNotifications;
use App\Support\Orders\OrderRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use LogicException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Staff view of submitted order requests, and counselor assignment (Tier 1
 * COM-10 A: staff with permission assign by hand). Access is by the
 * `order-requests` permission key from the route name.
 */
class OrderRequestController extends Controller
{
    public function __construct(
        private readonly OrderRequests $requests,
        private readonly OrderNotifications $notifications,
    ) {}

    public function index(): Response
    {
        return Inertia::render('Admin/OrderRequest/Index', [
            'requests' => OrderRequest::query()
                ->with(['service:id,name', 'company:id,name'])
                ->orderByRaw("case status when 'new' then 0 when 'assigned' then 1 else 2 end")
                ->orderByDesc('is_quick_response')
                ->orderBy('submitted_at')
                ->get()
                ->map(fn (OrderRequest $request): array => [
                    'id' => $request->id,
                    'reference' => $request->reference,
                    'company' => data_get($request, 'company.name') ?? '—',
                    'service' => data_get($request, 'service.name') ?? '—',
                    'status' => $request->status,
                    'is_quick_response' => $request->is_quick_response,
                    'counselor' => $request->counselor_name,
                    'submitted_at' => $request->submitted_at->toIso8601String(),
                ]),
        ]);
    }

    public function show(OrderRequest $orderRequest): Response
    {
        $orderRequest->load(['service:id,name', 'company', 'submittedBy:id,name,email']);

        return Inertia::render('Admin/OrderRequest/Show', [
            'request' => [
                'id' => $orderRequest->id,
                'reference' => $orderRequest->reference,
                'service' => data_get($orderRequest, 'service.name') ?? '—',
                'status' => $orderRequest->status,
                'is_quick_response' => $orderRequest->is_quick_response,
                'submitted_at' => $orderRequest->submitted_at->toIso8601String(),
                'counselor_admin_id' => $orderRequest->counselor_admin_id,
                'counselor' => $orderRequest->counselor_name,
                'company' => [
                    'name' => data_get($orderRequest, 'company.name') ?? '—',
                    'type' => data_get($orderRequest, 'company.type'),
                    'industry' => data_get($orderRequest, 'company.industry'),
                    'phone' => data_get($orderRequest, 'company.phone'),
                ],
                'submitted_by' => $orderRequest->submittedBy?->only(['name', 'email']),
            ],
            'summary' => $orderRequest->answerSummary(),
            'extras' => $orderRequest->items()->with(['service', 'formVersion'])->get()->map(fn ($item): array => ['id' => $item->id, 'service' => data_get($item, 'service.name') ?? '—', 'summary' => $item->answerSummary()])->all(),
            'quotations' => $orderRequest->quotations()->get()->map(fn (Quotation $quotation): array => [
                'id' => $quotation->id,
                'reference' => $quotation->reference,
                'status' => $quotation->status,
                'version' => $quotation->current_version,
            ])->all(),
            'counselors' => $this->requests->counselors()->map(fn (Admin $admin): array => ['id' => $admin->id, 'name' => $admin->name])->all(),
        ]);
    }

    public function assign(Request $request, OrderRequest $orderRequest): RedirectResponse
    {
        $validated = $request->validate([
            'admin_id' => ['required', 'integer', Rule::exists('admin.admins', 'id')],
        ]);

        try {
            $this->requests->assign($orderRequest, Admin::findOrFail($validated['admin_id']));
            $this->notifications->requestAssigned($orderRequest->refresh());
        } catch (LogicException $e) {
            return back()->withErrors(['admin_id' => $e->getMessage()]);
        }

        return back()->with('success', 'Counselor assigned.');
    }

    /** A file the client attached to a question of the request (or of one of its other services). */
    public function file(Request $request, OrderRequest $orderRequest, string $key): StreamedResponse
    {
        return OrderFileDownload::send($orderRequest, $key, $request->integer('item') ?: null);
    }
}
