<?php

namespace App\Support\Orders;

use App\Models\Admin;
use App\Models\OrderDraft;
use App\Models\OrderRequest;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use LogicException;

/**
 * Turns a finished draft into an order request, and assigns requests to
 * counselors. Numbers use a fixed format, REQ-<year>-<5 digits> (Tier 1 ARC-14 B).
 */
class OrderRequests
{
    public function __construct(private readonly OrderDrafts $drafts) {}

    /**
     * Send the draft. Required answers must now all be given. The form version
     * and the answers are frozen on the request, and the draft is removed.
     *
     * @throws ValidationException when answers are missing or no longer fit
     */
    public function submit(OrderDraft $draft, User $user, bool $quickResponse = false): OrderRequest
    {
        // A newer published form applies; answers that no longer fit are dropped
        // and then show up as missing below.
        $this->drafts->syncToLatestForm($draft);
        $draft->load('formVersion');

        $result = $draft->formVersion->form()->validate($draft->answers ?? []);

        if ($result['errors'] !== []) {
            throw ValidationException::withMessages(array_map(fn (string $message): array => [$message], $result['errors']));
        }

        return DB::transaction(function () use ($draft, $user, $quickResponse, $result): OrderRequest {
            $request = $this->createWithReference([
                'company_id' => $draft->company_id,
                'service_id' => $draft->service_id,
                'service_form_version_id' => $draft->service_form_version_id,
                'answers' => $result['answers'],
                'status' => OrderRequest::NEW,
                'is_quick_response' => $quickResponse,
                'submitted_by_user_id' => $user->id,
                'submitted_at' => now(),
            ]);

            $draft->delete();

            return $request;
        });
    }

    /**
     * Admins who can act as counselors: those who hold the order-requests permission.
     *
     * @return Collection<int, Admin>
     */
    public function counselors(): Collection
    {
        return Admin::query()->orderBy('name')->get()
            ->filter(fn (Admin $admin): bool => $admin->canAccess('order-requests'))
            ->values();
    }

    public function assign(OrderRequest $request, Admin $counselor): OrderRequest
    {
        if (! $counselor->canAccess('order-requests')) {
            throw new LogicException('That person is not a counselor.');
        }

        if ($request->status === OrderRequest::CLOSED) {
            throw new LogicException('A closed request cannot be assigned.');
        }

        $request->update([
            'status' => OrderRequest::ASSIGNED,
            'counselor_admin_id' => $counselor->getKey(),
            'counselor_name' => $counselor->name,
            'assigned_at' => now(),
        ]);

        return $request;
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function createWithReference(array $attributes): OrderRequest
    {
        $year = now()->year;

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $next = OrderRequest::withoutGlobalScopes()->withTrashed()->where('reference', 'like', "REQ-{$year}-%")->count() + 1 + $attempt;

            try {
                return DB::transaction(fn () => OrderRequest::withoutGlobalScopes()->create($attributes + [
                    'reference' => sprintf('REQ-%d-%05d', $year, $next),
                ]));
            } catch (QueryException $e) {
                // Another request took this number a moment ago: try the next one.
                if ($attempt === 4 || ! str_contains($e->getMessage(), 'order_requests_reference_unique')) {
                    throw $e;
                }
            }
        }

        throw new LogicException('Could not create a request number.');
    }
}
