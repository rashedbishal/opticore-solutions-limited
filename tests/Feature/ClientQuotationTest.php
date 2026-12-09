<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Models\Service;
use App\Models\ServiceOrder;
use App\Models\User;
use App\Support\Quotations\Quotations;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\LaravelPdf\Facades\Pdf;
use Spatie\LaravelPdf\PdfBuilder;

function sentQuotation($test, array $overrides = []): Quotation
{
    $quotations = app(Quotations::class);
    $quotation = $quotations->create($test->orderRequest, $test->counselor, array_merge([
        'currency' => 'BDT',
        'lines' => [['description' => 'Video editing', 'quantity' => 20, 'unit_price' => 25]],
        'payment_terms' => [['label' => 'Advance', 'percent' => 50], ['label' => 'On delivery', 'percent' => 50]],
    ], $overrides));
    $quotations->send($quotation, $test->counselor);

    return $quotation->refresh();
}

beforeEach(function () {
    $this->company = Company::factory()->create(['name' => 'Green Homes Ltd']);
    $this->client = User::factory()->create();
    $this->client->forceFill(['company_id' => $this->company->id])->save();
    $this->counselor = Admin::factory()->withPermissions(['order-requests'])->create();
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

it('keeps quotations away from guests and unverified clients', function () {
    $this->get(route('quotations.index'))->assertRedirect(route('login'));

    $unverified = User::factory()->unverified()->create();
    $this->actingAs($unverified)->get(route('quotations.index'))->assertRedirect(route('verification.notice'));
});

it('lists the client quotations that were sent, not drafts', function () {
    $sent = sentQuotation($this);
    app(Quotations::class)->create($this->orderRequest, $this->counselor, [
        'currency' => 'BDT', 'lines' => [['description' => 'Draft only', 'quantity' => 1, 'unit_price' => 1]],
    ]);

    $this->actingAs($this->client)->get(route('quotations.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('Quotations/Index')
            ->has('quotations', 1)
            ->where('quotations.0.reference', $sent->reference)
            ->where('quotations.0.total', '575.00'));
});

it('shows a sent quotation with the amount due at each payment', function () {
    $quotation = sentQuotation($this);

    $this->actingAs($this->client)->get(route('quotations.show', $quotation))
        ->assertInertia(fn (Assert $page) => $page
            ->component('Quotations/Show')
            ->where('quotation.status', 'sent')
            ->where('version.total', '575.00')
            ->where('version.payment_terms.0.amount', '287.50')
            ->where('version.lines.0.amount', '500.00'));
});

it('hides drafts and quotations waiting for approval from the client', function () {
    $draft = app(Quotations::class)->create($this->orderRequest, $this->counselor, [
        'currency' => 'BDT', 'lines' => [['description' => 'x', 'quantity' => 1, 'unit_price' => 1]],
    ]);
    $pending = sentQuotation($this, ['discount_percent' => 20]);

    $this->actingAs($this->client)->get(route('quotations.show', $draft))->assertNotFound();
    $this->actingAs($this->client)->get(route('quotations.show', $pending))->assertNotFound();
    $this->actingAs($this->client)->post(route('quotations.approve', $pending))->assertNotFound();
});

it('lets the client approve it, logs who and where, and confirms the order', function () {
    $quotation = sentQuotation($this);

    $this->actingAs($this->client)
        ->withHeader('User-Agent', 'ClientBrowser/2.0')
        ->post(route('quotations.approve', $quotation))
        ->assertSessionHas('success');

    $quotation->refresh();
    $order = ServiceOrder::firstOrFail();

    expect($quotation->status)->toBe('approved')
        ->and($quotation->decided_by_user_id)->toBe($this->client->id)
        ->and($quotation->decided_user_agent)->toBe('ClientBrowser/2.0')
        ->and($quotation->decided_ip)->not->toBeNull()
        ->and($order->total)->toBe('575.00')
        ->and($order->company_id)->toBe($this->company->id);
});

it('cannot approve twice', function () {
    $quotation = sentQuotation($this);
    $this->actingAs($this->client)->post(route('quotations.approve', $quotation));

    $this->actingAs($this->client)->post(route('quotations.approve', $quotation))->assertSessionHasErrors('quotation');

    expect(ServiceOrder::count())->toBe(1);
});

it('lets the client decline with a reason', function () {
    $quotation = sentQuotation($this);

    $this->actingAs($this->client)->post(route('quotations.reject', $quotation), ['reason' => 'Too expensive'])->assertSessionHas('success');

    expect($quotation->refresh()->status)->toBe('rejected')
        ->and($quotation->rejection_reason)->toBe('Too expensive')
        ->and(ServiceOrder::count())->toBe(0);
});

it('marks an old quotation expired when opened and lets the client ask for a renewal once', function () {
    $quotation = sentQuotation($this);
    $this->travel(15)->days();

    $this->actingAs($this->client)->get(route('quotations.show', $quotation))
        ->assertInertia(fn (Assert $page) => $page->where('quotation.status', 'expired'));

    $this->actingAs($this->client)->post(route('quotations.approve', $quotation))->assertSessionHasErrors('quotation');

    $this->actingAs($this->client)->post(route('quotations.renew', $quotation))->assertSessionHas('success');
    expect($quotation->refresh()->renewal_requested_at)->not->toBeNull();
});

it('refuses a renewal request for a quotation that is still valid', function () {
    $quotation = sentQuotation($this);

    $this->actingAs($this->client)->post(route('quotations.renew', $quotation))->assertSessionHasErrors('quotation');
});

it('never shows or changes another company quotation', function () {
    $quotation = sentQuotation($this);
    $stranger = User::factory()->create();
    $stranger->forceFill(['company_id' => Company::factory()->create()->id])->save();

    $this->actingAs($stranger)->get(route('quotations.index'))->assertInertia(fn (Assert $page) => $page->has('quotations', 0));
    $this->actingAs($stranger)->get(route('quotations.show', $quotation))->assertNotFound();
    $this->actingAs($stranger)->post(route('quotations.approve', $quotation))->assertNotFound();
    $this->actingAs($stranger)->post(route('quotations.reject', $quotation))->assertNotFound();
    $this->actingAs($stranger)->get(route('quotations.pdf', $quotation))->assertNotFound();

    expect($quotation->refresh()->status)->toBe('sent');
});

it('serves the quotation as a PDF to its own company only', function () {
    Pdf::fake();
    $quotation = sentQuotation($this);

    $this->actingAs($this->client)->get(route('quotations.pdf', $quotation))->assertOk();

    Pdf::assertRespondedWithPdf(fn (PdfBuilder $pdf) => $pdf->contains($quotation->reference) && $pdf->contains('575.00'));
});

it('renders the PDF view with the figures and terms', function () {
    $quotation = sentQuotation($this, ['notes' => 'Thank you']);

    $html = view('pdf.quotation', [
        'quotation' => $quotation,
        'version' => $quotation->currentVersion(),
        'company' => $this->company,
        'service' => 'Video Editing',
    ])->render();

    expect($html)->toContain($quotation->reference)
        ->toContain('Green Homes Ltd')
        ->toContain('575.00')
        ->toContain('Advance')
        ->toContain('Thank you');
});
