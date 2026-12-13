<?php

namespace App\Http\Controllers;

use App\Models\OrderRequest;
use Inertia\Inertia;
use Inertia\Response;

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
                    'service' => $request->service->name,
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
                'service' => $orderRequest->service->name,
                'status' => $orderRequest->status,
                'is_quick_response' => $orderRequest->is_quick_response,
                'submitted_at' => $orderRequest->submitted_at->toIso8601String(),
                'counselor' => $orderRequest->counselor_name,
            ],
            'summary' => $orderRequest->answerSummary(),
            'extras' => $orderRequest->items()->with(['service', 'formVersion'])->get()->map(fn ($item): array => ['service' => $item->service->name, 'summary' => $item->answerSummary()])->all(),
        ]);
    }
}
