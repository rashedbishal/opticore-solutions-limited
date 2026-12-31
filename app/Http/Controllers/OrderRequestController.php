<?php

namespace App\Http\Controllers;

use App\Models\OrderRequest;
use App\Support\Orders\OrderFileDownload;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * A client's sent orders. Limited to the signed-in client's company by the
 * BelongsToCompany scope.
 */
class OrderRequestController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('OrderRequests/Index', [
            'requests' => OrderRequest::query()->with('service:id,name')->latest('submitted_at')->get()
                ->map(fn (OrderRequest $request): array => [
                    'id' => $request->id,
                    'reference' => $request->reference,
                    'service' => data_get($request, 'service.name') ?? '—',
                    'status' => $request->status,
                    'submitted_at' => $request->submitted_at->toIso8601String(),
                ]),
        ]);
    }

    public function show(OrderRequest $orderRequest): Response
    {
        return Inertia::render('OrderRequests/Show', [
            'request' => [
                'id' => $orderRequest->id,
                'reference' => $orderRequest->reference,
                'service' => data_get($orderRequest, 'service.name') ?? '—',
                'status' => $orderRequest->status,
                'is_quick_response' => $orderRequest->is_quick_response,
                'submitted_at' => $orderRequest->submitted_at->toIso8601String(),
                'counselor' => $orderRequest->counselor_name,
            ],
            'summary' => $orderRequest->answerSummary(),
            'extras' => $orderRequest->items()->with(['service', 'formVersion'])->get()->map(fn ($item): array => ['id' => $item->id, 'service' => data_get($item, 'service.name') ?? '—', 'summary' => $item->answerSummary()])->all(),
        ]);
    }

    /** A file the client attached to a question of their own request (or of one of its other services). */
    public function file(Request $request, OrderRequest $orderRequest, string $key): StreamedResponse
    {
        return OrderFileDownload::send($orderRequest, $key, $request->integer('item') ?: null);
    }
}
