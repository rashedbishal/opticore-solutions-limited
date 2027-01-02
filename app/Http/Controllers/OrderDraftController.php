<?php

namespace App\Http\Controllers;

use App\Models\OrderDraft;
use App\Models\Service;
use App\Models\User;
use App\Support\Checkout\ServiceCheckout;
use App\Support\Orders\OrderDrafts;
use App\Support\Orders\OrderFiles;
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
            'drafts' => OrderDraft::query()->with('service:id,name')->whereNull('parent_draft_id')->latest('last_saved_at')->get()
                ->map(fn (OrderDraft $draft): array => [
                    'id' => $draft->id,
                    'service' => data_get($draft, 'service.name') ?? '—',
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
        $validated = $request->validate(['service_id' => ['required', 'string'], 'parent_draft_id' => ['nullable', 'string']]);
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
            if (isset($validated['parent_draft_id'])) {
                $main = OrderDraft::query()->findOrFail($validated['parent_draft_id']);
                $draft = $this->drafts->createCompanion($main, $service);

                return redirect()->route('order-drafts.show', $draft);
            }

            $draft = $this->drafts->create($user->company, $service);
        } catch (LogicException $e) {
            return back()->withErrors(['service_id' => $e->getMessage()]);
        }

        return redirect()->route('order-drafts.show', $draft);
    }

    public function show(OrderDraft $draft): Response
    {
        // a draft of a service that is gone, or whose form is gone, cannot be filled in: a plain "not found" instead of an error
        abort_if($draft->service === null || $draft->formVersion === null, 404);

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
            // BDT per US dollar, for the BDT | USD switch on the estimate (null when the rate cannot be had)
            'usdRate' => ServiceCheckout::bdtRate(),
            'estimate' => [
                'price_from' => $draft->service->getAttribute('price_from'),
                'price_to' => $draft->service->getAttribute('price_to'),
                'days_from' => $draft->service->getAttribute('days_from'),
                'days_to' => $draft->service->getAttribute('days_to'),
            ],
            'droppedAnswers' => $dropped,
            'parentId' => $draft->parent_draft_id,
            'multi' => OrderDrafts::multiServiceOn() && $draft->parent_draft_id === null,
            'companions' => OrderDraft::query()->with('service:id,name')->where('parent_draft_id', $draft->id)->orderBy('created_at')->get()
                ->map(fn (OrderDraft $c): array => ['id' => $c->id, 'service' => data_get($c, 'service.name') ?? '—'])->all(),
            'otherServices' => OrderDrafts::multiServiceOn() && $draft->parent_draft_id === null
                ? Service::query()->where('is_active', true)->whereHas('formVersions')->orderBy('name')->get(['id', 'name'])->map(fn (Service $s): array => ['id' => $s->id, 'name' => $s->name])->all()
                : [],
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

    /**
     * The client attaches a file to a 'file' question. It is stored privately and becomes that question's answer
     * (an earlier file of the same question is replaced).
     */
    public function upload(Request $request, OrderDraft $draft, OrderFiles $files): JsonResponse
    {
        $validated = $request->validate(['field' => ['required', 'string', 'max:64']] + OrderFiles::rules());

        $this->drafts->syncToLatestForm($draft);
        $field = collect($draft->formVersion->form()->fields())->first(fn (array $f): bool => $f['key'] === $validated['field'] && $f['type'] === 'file');

        if ($field === null) {
            return response()->json(['message' => 'That question does not take a file.'], 422);
        }

        $answers = $draft->answers ?? [];
        $old = $answers[$field['key']] ?? null;
        $path = $files->store($draft, $request->file('file'));
        $answers[$field['key']] = $path;

        $errors = $this->drafts->save($draft, $answers);

        if ($errors !== []) {
            $files->delete($path, (string) $draft->company_id);

            return response()->json(['message' => (string) collect($errors)->first(), 'errors' => $errors], 422);
        }

        if (is_string($old) && $old !== $path) {
            $files->delete($old, (string) $draft->company_id);
        }

        return response()->json(['path' => $path, 'name' => OrderFiles::displayName($path)]);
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
        // The other services of the same order go with it.
        OrderDraft::query()->where('parent_draft_id', $draft->id)->get()->each->delete();
        $draft->delete();

        return redirect()->route('order-drafts.index')->with('success', 'Draft deleted.');
    }
}
