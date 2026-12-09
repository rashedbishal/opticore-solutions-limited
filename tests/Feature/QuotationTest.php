<?php

use App\Models\Admin;
use App\Models\ApprovalRequest;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Support\Approvals\ApprovalEngine;
use App\Support\Quotations\Quotations;
use App\Support\Quotations\QuotationTotals;
use Illuminate\Validation\ValidationException;

function quotationContent(array $overrides = []): array
{
    return array_merge([
        'currency' => 'BDT',
        'lines' => [
            ['description' => 'Video editing, 20 seconds', 'quantity' => 20, 'unit_price' => 25],
            ['description' => 'Subtitles', 'quantity' => 1, 'unit_price' => 300],
        ],
        'payment_terms' => [['label' => 'Advance', 'percent' => 50], ['label' => 'On delivery', 'percent' => 50]],
    ], $overrides);
}

beforeEach(function () {
    $this->quotations = app(Quotations::class);
    $this->company = Company::factory()->create();
    $this->client = User::factory()->create();
    $this->client->forceFill(['company_id' => $this->company->id])->save();
    $this->counselor = Admin::factory()->withPermissions(['order-requests'])->create(['name' => 'Sadia']);
    $this->superAdmin = Admin::factory()->fullAccess()->create();
    $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video Editing', 'slug' => 'video-editing']);
    $service->publishForm();
    $this->orderRequest = OrderRequest::withoutGlobalScopes()->create([
        'reference' => 'REQ-2026-00001',
        'company_id' => $this->company->id,
        'service_id' => $service->id,
        'service_form_version_id' => $service->latestFormVersion()->id,
        'answers' => [],
        'submitted_at' => now(),
    ]);
});

describe('totals', function () {
    it('adds VAT on top of prices', function () {
        $totals = QuotationTotals::calculate([['description' => 'x', 'quantity' => 1, 'unit_price' => '10000']], 0, 15, false);

        expect($totals)->toMatchArray(['subtotal' => '10000.00', 'vat_amount' => '1500.00', 'total' => '11500.00']);
    });

    it('takes VAT out of prices that already include it', function () {
        $totals = QuotationTotals::calculate([['description' => 'x', 'quantity' => 1, 'unit_price' => '11500']], 0, 15, true);

        expect($totals)->toMatchArray(['subtotal' => '11500.00', 'vat_amount' => '1500.00', 'total' => '11500.00']);
    });

    it('applies the discount before VAT', function () {
        $totals = QuotationTotals::calculate([['description' => 'x', 'quantity' => 1, 'unit_price' => '1000']], 10, 15, false);

        expect($totals)->toMatchArray(['subtotal' => '1000.00', 'discount_amount' => '100.00', 'vat_amount' => '135.00', 'total' => '1035.00']);
    });

    it('rounds to two places, half up, without floating point drift', function () {
        $totals = QuotationTotals::calculate([['description' => 'x', 'quantity' => '3', 'unit_price' => '0.335']], 0, 0, false);

        expect($totals['lines'][0]['amount'])->toBe('1.01')
            ->and($totals['total'])->toBe('1.01');

        $sum = QuotationTotals::calculate([
            ['description' => 'a', 'quantity' => 1, 'unit_price' => '0.1'],
            ['description' => 'b', 'quantity' => 1, 'unit_price' => '0.2'],
        ], 0, 0, false);

        expect($sum['total'])->toBe('0.30');
    });

    it('handles fractional quantities', function () {
        $totals = QuotationTotals::calculate([['description' => 'x', 'quantity' => '20.5', 'unit_price' => '25']], 0, 0, false);

        expect($totals['total'])->toBe('512.50');
    });
});

describe('writing', function () {
    it('creates a numbered draft with the totals and a snapshot of the defaults', function () {
        $quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent());
        $version = $quotation->currentVersion();

        expect($quotation->reference)->toBe('QT-'.now()->year.'-00001')
            ->and($quotation->status)->toBe('draft')
            ->and($quotation->created_by_name)->toBe('Sadia')
            ->and($quotation->company_id)->toBe($this->company->id)
            ->and($version->version)->toBe(1)
            ->and($version->subtotal)->toBe('800.00')
            ->and($version->vat_amount)->toBe('120.00')
            ->and($version->total)->toBe('920.00')
            ->and((float) $version->vat_rate)->toBe(15.0)
            ->and($version->sent_at)->toBeNull();
    });

    it('rejects bad content', function (array $content) {
        expect(fn () => $this->quotations->create($this->orderRequest, $this->counselor, quotationContent($content)))
            ->toThrow(ValidationException::class);
        expect(Quotation::withoutGlobalScopes()->count())->toBe(0);
    })->with([
        'no lines' => [['lines' => []]],
        'unknown currency' => [['currency' => 'EUR']],
        'negative price' => [['lines' => [['description' => 'x', 'quantity' => 1, 'unit_price' => -5]]]],
        'zero quantity' => [['lines' => [['description' => 'x', 'quantity' => 0, 'unit_price' => 5]]]],
        'discount over 100' => [['discount_percent' => 101]],
        'payment schedule not 100' => [['payment_terms' => [['label' => 'Advance', 'percent' => 40]]]],
    ]);

    it('defaults to full payment on approval', function () {
        $content = quotationContent();
        unset($content['payment_terms']);

        $version = $this->quotations->create($this->orderRequest, $this->counselor, $content)->currentVersion();

        expect($version->payment_terms)->toBe([['label' => 'Full payment on approval', 'percent' => 100]]);
    });

    it('edits only the draft', function () {
        $quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent());
        $this->quotations->saveDraft($quotation, quotationContent(['discount_percent' => 5]));

        expect($quotation->currentVersion()->discount_amount)->toBe('40.00');

        $this->quotations->send($quotation, $this->counselor);

        expect(fn () => $this->quotations->saveDraft($quotation->refresh(), quotationContent()))->toThrow(LogicException::class);
    });
});

describe('sending', function () {
    it('sends a quotation within the limits straight away and sets its validity', function () {
        $quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent());

        expect($this->quotations->send($quotation, $this->counselor))->toBe('sent');

        $version = $quotation->refresh()->currentVersion();

        expect($quotation->status)->toBe('sent')
            ->and($version->sent_at)->not->toBeNull()
            ->and($version->valid_until->toDateString())->toBe(now()->addDays(14)->toDateString());
    });

    it('holds a big discount for a Super Admin before it goes out', function () {
        $quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent(['discount_percent' => 15]));

        expect($this->quotations->send($quotation, $this->counselor))->toBe('pending_approval')
            ->and($quotation->refresh()->status)->toBe('pending_approval')
            ->and($quotation->currentVersion()->sent_at)->toBeNull();

        $approval = ApprovalRequest::first();
        expect($approval->type)->toBe('quotation')
            ->and($approval->steps->first()->rule)->toBe('super_admin');

        // still waiting
        expect($this->quotations->send($quotation, $this->counselor))->toBe('pending_approval');

        app(ApprovalEngine::class)->approve($approval, $this->superAdmin);

        expect($this->quotations->send($quotation, $this->counselor))->toBe('sent')
            ->and($quotation->refresh()->status)->toBe('sent');
    });

    it('returns a rejected quotation to draft', function () {
        $quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent(['discount_percent' => 15]));
        $this->quotations->send($quotation, $this->counselor);
        app(ApprovalEngine::class)->reject(ApprovalRequest::first(), $this->superAdmin, 'Too generous');

        expect($this->quotations->send($quotation, $this->counselor))->toBe('approval_rejected')
            ->and($quotation->refresh()->status)->toBe('draft');
    });

    it('also holds a very large total for approval', function () {
        $quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent([
            'lines' => [['description' => 'Big project', 'quantity' => 1, 'unit_price' => 600000]],
        ]));

        expect($this->quotations->send($quotation, $this->counselor))->toBe('pending_approval');
    });

    it('does not send a quotation twice', function () {
        $quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent());
        $this->quotations->send($quotation, $this->counselor);

        expect(fn () => $this->quotations->send($quotation->refresh(), $this->counselor))->toThrow(LogicException::class);
    });
});

describe('changing after sending', function () {
    beforeEach(function () {
        $this->quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent());
        $this->quotations->send($this->quotation, $this->counselor);
        $this->quotation->refresh();
    });

    it('makes a new version for any price change and keeps the old one as sent', function () {
        $second = $this->quotations->revise($this->quotation);

        expect($second->version)->toBe(2)
            ->and($second->sent_at)->toBeNull()
            ->and($second->total)->toBe('920.00')
            ->and($this->quotation->refresh()->status)->toBe('draft')
            ->and($this->quotation->current_version)->toBe(2);

        $this->quotations->saveDraft($this->quotation, quotationContent(['lines' => [['description' => 'Cheaper', 'quantity' => 1, 'unit_price' => 100]]]));

        $first = $this->quotation->versions()->where('version', 1)->first();

        expect($first->total)->toBe('920.00')
            ->and($first->sent_at)->not->toBeNull()
            ->and($this->quotation->currentVersion()->total)->toBe('115.00');
    });

    it('corrects wording in place without a new version', function () {
        $this->quotations->updateWording($this->quotation, ['terms' => 'Fixed typo.', 'notes' => 'Hello', 'total' => '1']);

        $version = $this->quotation->currentVersion();

        expect($version->terms)->toBe('Fixed typo.')
            ->and($version->notes)->toBe('Hello')
            ->and($version->total)->toBe('920.00')
            ->and($this->quotation->versions()->count())->toBe(1);
    });
});

describe('the client decides', function () {
    beforeEach(function () {
        $this->quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent());
        $this->quotations->send($this->quotation, $this->counselor);
        $this->quotation->refresh();
    });

    it('approves the whole quotation, logs who and from where, and creates the order', function () {
        $order = $this->quotations->approve($this->quotation, $this->client, '203.0.113.7', 'TestBrowser/1.0');

        $this->quotation->refresh();

        expect($order)->toBeInstanceOf(ServiceOrder::class)
            ->and($order->reference)->toBe('SO-'.now()->year.'-00001')
            ->and($order->total)->toBe('920.00')
            ->and($order->currency)->toBe('BDT')
            ->and($order->company_id)->toBe($this->company->id)
            ->and($order->payment_terms)->toBe([['label' => 'Advance', 'percent' => 50], ['label' => 'On delivery', 'percent' => 50]])
            ->and($this->quotation->status)->toBe('approved')
            ->and($this->quotation->approved_version_id)->toBe($this->quotation->currentVersion()->id)
            ->and($this->quotation->decided_by_user_id)->toBe($this->client->id)
            ->and($this->quotation->decided_ip)->toBe('203.0.113.7')
            ->and($this->quotation->decided_user_agent)->toBe('TestBrowser/1.0')
            ->and($this->quotation->decided_at)->not->toBeNull();
    });

    it('cannot be approved twice, nor after rejection', function () {
        $this->quotations->approve($this->quotation, $this->client, null, null);

        expect(fn () => $this->quotations->approve($this->quotation->refresh(), $this->client, null, null))->toThrow(LogicException::class)
            ->and(ServiceOrder::withoutGlobalScopes()->count())->toBe(1);
    });

    it('rejects the whole quotation with a reason', function () {
        $this->quotations->reject($this->quotation, $this->client, 'Too expensive', null, null);

        expect($this->quotation->refresh()->status)->toBe('rejected')
            ->and($this->quotation->rejection_reason)->toBe('Too expensive')
            ->and(fn () => $this->quotations->approve($this->quotation, $this->client, null, null))->toThrow(LogicException::class)
            ->and(ServiceOrder::withoutGlobalScopes()->count())->toBe(0);
    });

    it('lets the counselor reopen a rejected quotation as a new version', function () {
        $this->quotations->reject($this->quotation, $this->client, 'Too expensive', null, null);

        $second = $this->quotations->revise($this->quotation->refresh());

        expect($second->version)->toBe(2)
            ->and($this->quotation->refresh()->status)->toBe('draft')
            ->and($this->quotation->rejection_reason)->toBeNull();
    });

    it('cannot be approved after it expired', function () {
        $this->travel(15)->days();

        expect(fn () => $this->quotations->approve($this->quotation, $this->client, null, null))->toThrow(LogicException::class)
            ->and($this->quotation->refresh()->status)->toBe('expired')
            ->and(ServiceOrder::withoutGlobalScopes()->count())->toBe(0);
    });

    it('marks overdue quotations expired by the daily command and allows a renewal request', function () {
        $this->artisan('quotations:expire');
        expect($this->quotation->refresh()->status)->toBe('sent');

        $this->travel(15)->days();
        $this->artisan('quotations:expire');
        expect($this->quotation->refresh()->status)->toBe('expired');

        $this->quotations->requestRenewal($this->quotation);
        expect($this->quotation->refresh()->renewal_requested_at)->not->toBeNull();

        $this->quotations->revise($this->quotation);
        expect($this->quotation->refresh()->status)->toBe('draft')
            ->and($this->quotation->renewal_requested_at)->toBeNull();
    });

    it('does not allow a renewal request for a live quotation', function () {
        expect(fn () => $this->quotations->requestRenewal($this->quotation))->toThrow(LogicException::class);
    });
});

it('keeps a quotation private to its company', function () {
    $quotation = $this->quotations->create($this->orderRequest, $this->counselor, quotationContent());
    $stranger = User::factory()->create();
    $stranger->forceFill(['company_id' => Company::factory()->create()->id])->save();

    $this->actingAs($stranger, 'web');

    expect(Quotation::find($quotation->id))->toBeNull()
        ->and(Quotation::count())->toBe(0);

    $this->actingAs($this->client, 'web');

    expect(Quotation::find($quotation->id))->not->toBeNull();
});
