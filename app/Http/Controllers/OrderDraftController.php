<?php

namespace App\Http\Controllers;

use App\Models\OrderDraft;
use App\Models\Service;
use App\Models\User;
use App\Support\Orders\OrderDrafts;
use App\Support\Orders\OrderNotifications;
use App\Support\Orders\OrderRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use LogicException;

/**
 * A client's unfinished orders. Every query is limited to the signed-in
 * client's company by the BelongsToCompany scope, so another company's draft
 * is simply "not found".
 */
class OrderDraftController extends Controller
{
    public function __construct(private readonly OrderDrafts $drafts) {}

    public function index(): Response
    {
        return Inertia::render('OrderDrafts/Index', [
            'drafts' => OrderDraft::query()->with('service:id,name')->latest('last_saved_at')->get()
                ->map(fn (OrderDraft $draft): array => [
                    'id' => $draft->id,
                    'service' => $draft->service->name,
                    'last_saved_at' => $draft->last_saved_at->toIso8601String(),
                    'expires_at' => $draft->expires_at->toIso8601String(),
                ]),
            'services' => Service::query()
                ->where('is_active', true)
                ->whereHas('formVersions')
                ->with('category:id,label')
                ->orderBy('name')
                ->get()
                ->map(fn (Service $service): array => [
                    'id' => $service->id,
                    'name' => $service->name,
                    'category' => $service->category?->label,
                ]),
            'limit' => (int) config('orders.max_open_drafts'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate(['service_id' => ['required', 'string']]);
        $service = Service::query()->whereKey($validated['service_id'])->first();

        if ($service === null) {
            return back()->withErrors(['service_id' => 'That service is not available.']);
        }

        /** @var User $user */
        $user = $request->user();

        if ($user->company === null) {
            return back()->withErrors(['service_id' => 'Your account has no company profile yet.']);
        }

        try {
            $draft = $this->drafts->create($user->company, $service);
        } catch (LogicException $e) {
            return back()->withErrors(['service_id' => $e->getMessage()]);
        }

        return redirect()->route('order-drafts.show', $draft);
    }

    public function show(OrderDraft $draft): Response
    {
        $dropped = $this->drafts->syncToLatestForm($draft);

        return Inertia::render('OrderDrafts/Show', [
            'draft' => [
                'id' => $draft->id,
                'service' => $draft->service->name,
                'answers' => (object) ($draft->answers ?? []),
                'last_saved_at' => $draft->last_saved_at->toIso8601String(),
                'expires_at' => $draft->expires_at->toIso8601String(),
            ],
            'form' => $draft->formVersion->form()->toArray(),
            'estimate' => [
                'price_from' => $draft->service->getAttribute('price_from'),
                'price_to' => $draft->service->getAttribute('price_to'),
                'days_from' => $draft->service->getAttribute('days_from'),
                'days_to' => $draft->service->getAttribute('days_to'),
            ],
            'droppedAnswers' => $dropped,
        ]);
    }

    /**
     * Autosave. Returns JSON so the page can save in the background.
     */
    public function update(Request $request, OrderDraft $draft): JsonResponse
    {
        $validated = $request->validate(['answers' => ['present', 'array']]);

        $errors = $this->drafts->save($draft, $validated['answers']);

        if ($errors !== []) {
            return response()->json(['saved' => false, 'errors' => $errors], 422);
        }

        return response()->json([
            'saved' => true,
            'last_saved_at' => $draft->last_saved_at->toIso8601String(),
            'expires_at' => $draft->expires_at->toIso8601String(),
        ]);
    }

    public function submit(Request $request, OrderDraft $draft, OrderRequests $requests, OrderNotifications $notifications): RedirectResponse
    {
        $validated = $request->validate(['quick_response' => ['sometimes', 'boolean']]);

        $orderRequest = $requests->submit($draft, $request->user(), (bool) ($validated['quick_response'] ?? false));
        $notifications->requestSubmitted($orderRequest);

        return redirect()->route('order-requests.show', $orderRequest)->with('success', 'Your request was sent. A counselor will be in touch.');
    }

    public function destroy(OrderDraft $draft): RedirectResponse
    {
        $draft->delete();

        return redirect()->route('order-drafts.index')->with('success', 'Draft deleted.');
    }
}
