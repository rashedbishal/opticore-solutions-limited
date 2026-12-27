<?php

namespace App\Support\Orders;

use App\Models\Admin;
use App\Models\OrderDraft;
use App\Models\OrderRequest;
use App\Models\User;
use App\Support\DocumentNumbers;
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

        if ($draft->parent_draft_id !== null) {
            throw ValidationException::withMessages(['draft' => 'Send the main draft: it carries the other services with it.']);
        }

        $result = $draft->formVersion->form()->validate($draft->answers ?? []);

        if ($result['errors'] !== []) {
            throw ValidationException::withMessages(array_map(fn (string $message): array => [$message], $result['errors']));
        }

        // The other services of the same order, each checked on its own form.
        $companions = OrderDraft::withoutGlobalScopes()->with('service')->where('parent_draft_id', $draft->id)->get();
        $extras = [];

        foreach ($companions as $companion) {
            $this->drafts->syncToLatestForm($companion);
            $companion->load('formVersion');
            $check = $companion->formVersion->form()->validate($companion->answers ?? []);

            if ($check['errors'] !== []) {
                throw ValidationException::withMessages(array_map(fn (string $message): array => ["{$companion->service->name}: {$message}"], $check['errors']));
            }

            $extras[] = ['draft' => $companion, 'answers' => $check['answers']];
        }

        return DB::transaction(function () use ($draft, $user, $quickResponse, $result, $extras): OrderRequest {
            /** @var OrderRequest $request */
            $request = DocumentNumbers::create(OrderRequest::class, 'REQ', [
                'company_id' => $draft->company_id,
                'service_id' => $draft->service_id,
                'service_form_version_id' => $draft->service_form_version_id,
                'answers' => $result['answers'],
                'status' => OrderRequest::NEW,
                'is_quick_response' => $quickResponse,
                'submitted_by_user_id' => $user->id,
                'submitted_at' => now(),
            ]);

            foreach ($extras as $extra) {
                $request->items()->create([
                    'service_id' => $extra['draft']->service_id,
                    'service_form_version_id' => $extra['draft']->service_form_version_id,
                    'answers' => $extra['answers'],
                ]);
                $extra['draft']->delete();
            }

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
        // Permissions loaded in two queries for everybody (this runs on every CMS page), switched-off logins left out.
        return Admin::query()->whereNull('disabled_at')->with(['roles.permissions', 'permissions'])->orderBy('name')->get()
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
}
