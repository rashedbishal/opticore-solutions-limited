<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Deliverable;
use App\Models\DeliverableVersion;
use App\Models\Invoice;
use App\Models\OrderDraft;
use App\Models\OrderRequest;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\Service;
use App\Models\User;
use App\Support\Orders\OrderDrafts;
use App\Support\Orders\OrderNotifications;
use App\Support\Orders\OrderRequests;
use App\Support\Projects\Deliverables;
use App\Support\Projects\ProjectRoom;
use App\Support\Projects\Projects;
use App\Support\Quotations\Quotations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Version 1 of the client API (ARC-05): the same data as the client portal
 * screens, read-only, behind a personal token. Everything goes through the
 * models the website uses, so a client only ever sees their own company.
 */
class ClientApiController extends Controller
{
    public function token(Request $request): JsonResponse
    {
        $validated = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string'], 'device' => ['nullable', 'string', 'max:60']]);
        $user = User::query()->where('email', Str::lower($validated['email']))->first();

        // One message for every failure, so it does not reveal which accounts exist.
        if ($user === null || ! Hash::check($validated['password'], $user->password) || $user->email_verified_at === null || $user->company_id === null) {
            return response()->json(['message' => 'The details are not right.'], 422);
        }

        return response()->json(['token' => $user->createToken($validated['device'] ?? 'api')->plainTextToken]);
    }

    public function revoke(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['ok' => true]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json(['data' => ['name' => $user->name, 'email' => $user->email, 'company' => $user->company?->name]]);
    }

    public function orderRequests(): JsonResponse
    {
        return response()->json(['data' => OrderRequest::query()->with('service:id,name')->latest('submitted_at')->limit(100)->get()
            ->map(fn (OrderRequest $r): array => ['reference' => $r->reference, 'service' => $r->service->name, 'status' => $r->status, 'submitted_at' => $r->submitted_at?->toIso8601String()])->all()]);
    }

    public function quotations(): JsonResponse
    {
        // Drafts are the agency's own working copy: the client sees what was sent.
        return response()->json(['data' => Quotation::query()->whereNotIn('status', [Quotation::DRAFT, Quotation::PENDING_APPROVAL])->latest()->limit(100)->get()
            ->map(function (Quotation $q): array {
                $version = $q->currentVersion();

                return ['reference' => $q->reference, 'status' => $q->status, 'total' => $version->total, 'currency' => $version->currency, 'valid_until' => $version->valid_until?->toDateString()];
            })->all()]);
    }

    public function invoices(): JsonResponse
    {
        // Only invoices that were issued: drafts are not shown to clients.
        return response()->json(['data' => Invoice::query()->where('status', '!=', Invoice::DRAFT)->latest('issued_at')->limit(100)->get()
            ->map(fn (Invoice $i): array => ['reference' => $i->reference, 'label' => $i->label, 'status' => $i->status, 'currency' => $i->currency, 'amount' => $i->amount, 'outstanding' => $i->outstanding(), 'due_on' => $i->due_on?->toDateString()])->all()]);
    }

    public function projects(Projects $projects): JsonResponse
    {
        return response()->json(['data' => Project::query()->with('status:id,name')->latest()->limit(100)->get()
            ->map(fn (Project $p): array => ['id' => $p->id, 'reference' => $p->reference, 'name' => $p->name, 'status' => $p->status->name, 'progress' => $projects->progress($p), 'due_on' => $p->due_on?->toDateString()])->all()]);
    }

    private const VISIBLE_QUOTATIONS = [Quotation::SENT, Quotation::APPROVED, Quotation::REJECTED, Quotation::EXPIRED];

    private function quotation(string $reference): Quotation
    {
        return Quotation::query()->where('reference', $reference)->whereIn('status', self::VISIBLE_QUOTATIONS)->firstOrFail();
    }

    public function quotation_show(string $reference): JsonResponse
    {
        $q = $this->quotation($reference);
        $v = $q->currentVersion();

        return response()->json(['data' => [
            'reference' => $q->reference, 'status' => $q->status, 'currency' => $v->currency, 'total' => $v->total, 'subtotal' => $v->subtotal,
            'vat_amount' => $v->vat_amount, 'discount_amount' => $v->discount_amount, 'lines' => $v->lines, 'payment_terms' => $v->payment_terms,
            'terms' => $v->fullTerms(), 'scope' => $v->getAttribute('scope'), 'assumptions' => $v->getAttribute('assumptions'), 'exclusions' => $v->getAttribute('exclusions'), 'deliverables_text' => $v->getAttribute('deliverables_text'), 'revisions_included' => $v->getAttribute('revisions_included'), 'valid_until' => $v->valid_until?->toDateString(),
        ]]);
    }

    public function quotation_approve(Request $request, string $reference, Quotations $quotations, OrderNotifications $notifications): JsonResponse
    {
        $q = $this->quotation($reference);

        try {
            $order = $quotations->approve($q, $request->user(), $request->ip(), $request->userAgent());
        } catch (\LogicException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $notifications->quotationApproved($q->refresh(), $order);

        return response()->json(['data' => ['order' => $order->reference]]);
    }

    public function quotation_reject(Request $request, string $reference, Quotations $quotations, OrderNotifications $notifications): JsonResponse
    {
        $q = $this->quotation($reference);
        $validated = $request->validate(['reason' => ['nullable', 'string', 'max:2000']]);

        try {
            $quotations->reject($q, $request->user(), $validated['reason'] ?? null, $request->ip(), $request->userAgent());
        } catch (\LogicException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $notifications->quotationRejected($q->refresh());

        return response()->json(['data' => ['status' => 'rejected']]);
    }

    public function project_show(Request $request, string $id, ProjectRoom $room): JsonResponse
    {
        $project = Project::query()->with('status:id,name')->findOrFail($id);
        $member = $room->isClientMember($project->id, $request->user()->id);

        return response()->json(['data' => [
            'reference' => $project->reference, 'name' => $project->name, 'status' => $project->status->name, 'due_on' => $project->due_on?->toDateString(),
            'deliverables' => Deliverable::where('project_id', $project->id)->with('versions')->get()->map(fn (Deliverable $d): array => [
                'name' => $d->name,
                'versions' => $d->versions->filter(fn (DeliverableVersion $v): bool => $v->released_at !== null)->map(fn (DeliverableVersion $v): array => ['id' => $v->id, 'version' => $v->version, 'file' => $v->original_name, 'decision' => $v->client_decision, 'can_decide' => $v->client_decision === null && $v->id === $d->versions->first()?->id])->values()->all(),
            ])->filter(fn (array $d): bool => $d['versions'] !== [])->values()->all(),
            // Staff-only notes never reach this: the room filters them out for a client.
            'messages' => $member ? $room->messages($project->id, true) : null,
        ]]);
    }

    public function project_message(Request $request, string $id, ProjectRoom $room): JsonResponse
    {
        $project = Project::query()->findOrFail($id);
        abort_unless($room->isClientMember($project->id, $request->user()->id), 403);
        $validated = $request->validate(['body' => ['required', 'string', 'max:5000']]);

        $room->post($project, $request->user()->name, $validated['body'], true, false, null, null);

        return response()->json(['data' => ['ok' => true]], 201);
    }

    /**
     * Services a client can start an order for.
     */
    public function services(): JsonResponse
    {
        return response()->json(['data' => Service::query()->where('is_active', true)->whereHas('formVersions')->with('category:id,label')->orderBy('name')->get()
            ->map(fn (Service $x): array => ['id' => $x->id, 'name' => $x->name, 'category' => $x->category?->label])->all()]);
    }

    public function drafts(): JsonResponse
    {
        return response()->json(['data' => OrderDraft::query()->with('service:id,name')->latest('last_saved_at')->get()
            ->map(fn (OrderDraft $d): array => ['id' => $d->id, 'service' => $d->service->name, 'last_saved_at' => $d->last_saved_at->toIso8601String(), 'expires_at' => $d->expires_at->toIso8601String()])->all()]);
    }

    public function draft_store(Request $request, OrderDrafts $drafts): JsonResponse
    {
        $validated = $request->validate(['service_id' => ['required', 'string']]);
        $service = Service::query()->where('is_active', true)->find($validated['service_id']);
        $company = $request->user()->company;

        if ($service === null || $company === null) {
            return response()->json(['message' => $service === null ? 'That service is not available.' : 'Your account has no company profile yet.'], 422);
        }

        try {
            $draft = $drafts->create($company, $service);
        } catch (\LogicException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json(['data' => ['id' => $draft->id]], 201);
    }

    public function draft_show(string $draft, OrderDrafts $drafts): JsonResponse
    {
        $d = OrderDraft::query()->findOrFail($draft);
        $dropped = $drafts->syncToLatestForm($d);

        return response()->json(['data' => [
            'id' => $d->id, 'service' => $d->service->name, 'answers' => (object) ($d->answers ?? []),
            'form' => $d->formVersion->form()->toArray(),
            'estimate' => ['price_from' => $d->service->getAttribute('price_from'), 'price_to' => $d->service->getAttribute('price_to'), 'days_from' => $d->service->getAttribute('days_from'), 'days_to' => $d->service->getAttribute('days_to')],
            'dropped_answers' => $dropped, 'last_saved_at' => $d->last_saved_at->toIso8601String(), 'expires_at' => $d->expires_at->toIso8601String(),
        ]]);
    }

    public function draft_save(Request $request, string $draft, OrderDrafts $drafts): JsonResponse
    {
        $d = OrderDraft::query()->findOrFail($draft);
        $validated = $request->validate(['answers' => ['present', 'array']]);
        $errors = $drafts->save($d, $validated['answers']);

        if ($errors !== []) {
            return response()->json(['saved' => false, 'errors' => $errors], 422);
        }

        return response()->json(['data' => ['saved' => true, 'last_saved_at' => $d->last_saved_at->toIso8601String(), 'expires_at' => $d->expires_at->toIso8601String()]]);
    }

    public function draft_submit(Request $request, string $draft, OrderRequests $requests, OrderNotifications $notifications): JsonResponse
    {
        $d = OrderDraft::query()->findOrFail($draft);
        $validated = $request->validate(['quick_response' => ['sometimes', 'boolean']]);

        try {
            $orderRequest = $requests->submit($d, $request->user(), (bool) ($validated['quick_response'] ?? false));
        } catch (ValidationException $e) {
            return response()->json(['message' => collect($e->errors())->flatten()->first(), 'errors' => $e->errors()], 422);
        } catch (\LogicException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $notifications->requestSubmitted($orderRequest);

        return response()->json(['data' => ['reference' => $orderRequest->reference]], 201);
    }

    public function draft_destroy(string $draft): JsonResponse
    {
        OrderDraft::query()->findOrFail($draft)->delete();

        return response()->json(['data' => ['ok' => true]]);
    }

    /**
     * One review once the project is delivered, as on the website.
     */
    public function project_review(Request $request, string $id, ProjectRoom $room): JsonResponse
    {
        $project = Project::query()->findOrFail($id);
        abort_unless($project->delivered_at !== null && $room->isClientMember($project->id, $request->user()->id), 403);
        $validated = $request->validate(['rating' => ['required', 'integer', 'between:1,5'], 'comment' => ['nullable', 'string', 'max:2000']]);

        if (DB::table('project_reviews')->where('project_id', $project->id)->exists()) {
            return response()->json(['message' => 'This project has already been reviewed.'], 409);
        }

        DB::table('project_reviews')->insertOrIgnore(['project_id' => $project->id, 'user_id' => $request->user()->id, 'rating' => $validated['rating'], 'comment' => $validated['comment'] ?? null, 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['data' => ['ok' => true]], 201);
    }

    public function deliverable_decide(Request $request, string $version, Deliverables $deliverables): JsonResponse
    {
        $v = DeliverableVersion::query()->findOrFail($version);
        // Released versions of this client's own projects only; anything else is not found.
        abort_unless($v->released_at !== null && Project::query()->whereKey($v->deliverable->project_id)->exists(), 404);
        $validated = $request->validate(['approve' => ['required', 'boolean'], 'note' => ['nullable', 'string', 'max:2000']]);

        try {
            $deliverables->clientDecide($v, (bool) $validated['approve'], $validated['note'] ?? null, $request->user());
        } catch (ValidationException $e) {
            return response()->json(['message' => collect($e->errors())->flatten()->first()], 422);
        }

        return response()->json(['data' => ['decision' => $v->refresh()->client_decision]]);
    }
}
