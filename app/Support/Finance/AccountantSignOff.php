<?php

namespace App\Support\Finance;

use App\Models\AccountantReview;
use App\Models\Admin;
use App\Models\LedgerAccount;
use App\Support\AgencySettings;
use Illuminate\Support\Collection;
use InvalidArgumentException;

/**
 * The accountant's sign-off on the books (FIN-03, FIN-04). The system proposes a standard chart of accounts and
 * the statements; the agency's accountant reviews them and the decision is recorded here. The year can then be
 * closed only once the chart and the statements are signed off (when that is switched on in the agency settings).
 */
class AccountantSignOff
{
    /**
     * What the accountant reviews. `version` is bumped when the way a part works changes, so an earlier approval
     * no longer counts for it.
     *
     * @var array<string, array{label: string, what: string, version: string}>
     */
    public const ITEMS = [
        'chart_of_accounts' => [
            'label' => 'Chart of accounts',
            'what' => 'The list of accounts the books use: codes, names and types. Download it, review it, and record the decision.',
            'version' => 'fingerprint',
        ],
        'statements' => [
            'label' => 'Financial statements',
            'what' => 'The profit and loss, balance sheet and trial balance, as the system prepares them from the books.',
            'version' => 'statements-v1',
        ],
        'year_end_close' => [
            'label' => 'Year-end closing',
            'what' => 'How a year is closed and locked, and that only the mother admin can reopen it with a reason.',
            'version' => 'close-v1',
        ],
        'mushak_invoice' => [
            'label' => 'Mushak invoice fields',
            'what' => 'The fields printed on the government (Mushak 6.3) invoice, including whether the buyer\'s BIN is needed.',
            'version' => 'mushak-v1',
        ],
    ];

    /** Items that must be signed off before a year can be closed. */
    public const REQUIRED_TO_CLOSE = ['chart_of_accounts', 'statements'];

    /** What the accountant would see for this item right now. */
    public function fingerprint(string $item): string
    {
        $this->assertItem($item);

        if (self::ITEMS[$item]['version'] !== 'fingerprint') {
            return self::ITEMS[$item]['version'];
        }

        return hash('sha256', LedgerAccount::query()->orderBy('code')->get(['code', 'name', 'type', 'is_active'])
            ->map(fn (LedgerAccount $a): string => implode('|', [$a->code, $a->name, $a->type, $a->is_active ? '1' : '0']))
            ->implode("\n"));
    }

    public function latest(string $item): ?AccountantReview
    {
        $this->assertItem($item);

        return AccountantReview::query()->where('item', $item)->latest('id')->first();
    }

    /**
     * pending (nobody has reviewed it), approved, stale (approved, but it has changed since), or changes_requested.
     */
    public function state(string $item): string
    {
        $latest = $this->latest($item);

        if ($latest === null) {
            return 'pending';
        }

        if ($latest->status === 'changes_requested') {
            return 'changes_requested';
        }

        return $latest->fingerprint === $this->fingerprint($item) ? 'approved' : 'stale';
    }

    /** Are the parts needed to close a year signed off? */
    public function clearedToClose(): bool
    {
        foreach (self::REQUIRED_TO_CLOSE as $item) {
            if ($this->state($item) !== 'approved') {
                return false;
            }
        }

        return true;
    }

    public function requiredToClose(): bool
    {
        return AgencySettings::int('accounting.require_signoff') === 1;
    }

    public function record(string $item, string $status, string $reviewerName, ?string $reviewerEmail, ?string $notes, Admin $by): AccountantReview
    {
        $this->assertItem($item);

        if (! in_array($status, ['approved', 'changes_requested'], true)) {
            throw new InvalidArgumentException('Unknown decision.');
        }

        return AccountantReview::create([
            'item' => $item,
            'status' => $status,
            'reviewer_name' => $reviewerName,
            'reviewer_email' => $reviewerEmail,
            'notes' => $notes,
            'fingerprint' => $this->fingerprint($item),
            'recorded_by_admin_id' => $by->id,
            'reviewed_on' => now()->toDateString(),
        ]);
    }

    /**
     * @return Collection<int, array{key: string, label: string, what: string, state: string, latest: array{status: string, reviewer_name: string, reviewer_email: string|null, notes: string|null, reviewed_on: string}|null}>
     */
    public function overview(): Collection
    {
        return collect(self::ITEMS)->map(function (array $meta, string $key): array {
            $latest = $this->latest($key);

            return [
                'key' => $key,
                'label' => $meta['label'],
                'what' => $meta['what'],
                'state' => $this->state($key),
                'latest' => $latest === null ? null : [
                    'status' => $latest->status,
                    'reviewer_name' => $latest->reviewer_name,
                    'reviewer_email' => $latest->reviewer_email,
                    'notes' => $latest->notes,
                    'reviewed_on' => $latest->reviewed_on->toDateString(),
                ],
            ];
        })->values();
    }

    private function assertItem(string $item): void
    {
        if (! array_key_exists($item, self::ITEMS)) {
            throw new InvalidArgumentException("Unknown review item {$item}.");
        }
    }
}
