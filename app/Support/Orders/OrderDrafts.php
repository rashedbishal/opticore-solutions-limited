<?php

namespace App\Support\Orders;

use App\Models\Company;
use App\Models\OrderDraft;
use App\Models\Service;
use Carbon\CarbonInterface;
use LogicException;

/**
 * Rules for client order drafts: how many a company may keep, autosave, and
 * moving a draft to the latest published form.
 *
 * A draft follows the form: when staff publish a new version, the draft moves
 * to it the next time it is opened, answers that no longer fit are dropped and
 * must be filled in again (Tier 1 CAT-06 B). Orders already sent keep the
 * version they were sent with.
 */
class OrderDrafts
{
    public function create(Company $company, Service $service): OrderDraft
    {
        if (! $service->is_active || $service->latestFormVersion() === null) {
            throw new LogicException('This service cannot be ordered yet.');
        }

        $open = OrderDraft::withoutGlobalScopes()->where('company_id', $company->id)->count();

        if ($open >= (int) config('orders.max_open_drafts')) {
            throw new LogicException('You have reached the limit of open drafts. Finish or delete one first.');
        }

        return OrderDraft::withoutGlobalScopes()->create([
            'company_id' => $company->id,
            'service_id' => $service->id,
            'service_form_version_id' => $service->latestFormVersion()->id,
            'answers' => [],
            'last_saved_at' => now(),
            'expires_at' => $this->expiryFromNow(),
        ]);
    }

    /**
     * Save answers as typed so far. Every answer given must fit its question;
     * required answers may still be missing.
     *
     * @param  array<string, mixed>  $answers
     * @return array<string, string> Errors by question key; nothing is saved when not empty.
     */
    public function save(OrderDraft $draft, array $answers): array
    {
        $this->syncToLatestForm($draft);

        $result = $draft->formVersion->form()->validate($answers, partial: true);

        if ($result['errors'] !== []) {
            return $result['errors'];
        }

        $draft->forceFill([
            'answers' => $result['answers'],
            'last_saved_at' => now(),
            'expires_at' => $this->expiryFromNow(),
            'reminded_day_23_at' => null,
            'reminded_day_29_at' => null,
        ])->save();

        return [];
    }

    /**
     * Move the draft to the latest published form. Returns the question keys
     * whose earlier answers were dropped because they no longer fit.
     *
     * @return array<int, string>
     */
    public function syncToLatestForm(OrderDraft $draft): array
    {
        $latest = $draft->service->latestFormVersion();

        if ($latest === null || $latest->id === $draft->service_form_version_id) {
            return [];
        }

        $before = $draft->answers ?? [];
        $kept = $latest->form()->validate($before, partial: true);

        // Answers that no longer fit are dropped; a failing answer is not kept.
        $answers = array_diff_key($kept['answers'], $kept['errors']);
        $dropped = array_values(array_diff(array_keys($before), array_keys($answers)));

        $draft->forceFill([
            'service_form_version_id' => $latest->id,
            'answers' => $answers,
        ])->save();
        $draft->setRelation('formVersion', $latest);

        return $dropped;
    }

    private function expiryFromNow(): CarbonInterface
    {
        return now()->addDays((int) config('orders.draft_expiry_days'));
    }
}
