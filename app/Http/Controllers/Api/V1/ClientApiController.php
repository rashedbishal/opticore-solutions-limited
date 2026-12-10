<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\OrderRequest;
use App\Models\Project;
use App\Models\Quotation;
use App\Models\User;
use App\Support\Projects\Projects;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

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
}
