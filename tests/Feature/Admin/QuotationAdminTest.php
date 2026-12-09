<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderRequest;
use App\Models\Quotation;
use App\Models\Service;
use App\Support\Quotations\Quotations;
use Inertia\Testing\AssertableInertia as Assert;

function quotationPayload(array $overrides = []): array
{
    return array_merge([
        'currency' => 'BDT',
        'lines' => [['description' => 'Video editing', 'quantity' => 20, 'unit_price' => 25]],
        'payment_terms' => [['label' => 'Full payment', 'percent' => 100]],
    ], $overrides);
}

/** Act as an admin with a clean session (the admin session carries a per-admin security stamp). */
function asAdmin($test, Admin $admin)
{
    $test->flushSession();

    return $test->actingAs($admin, 'admin');
}

beforeEach(function () {
    $this->counselor = Admin::factory()->withPermissions(['order-requests'])->create(['name' => 'Sadia']);
    $this->superAdmin = Admin::factory()->fullAccess()->create(['name' => 'Super']);
    $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video Editing', 'slug' => 'video-editing']);
    $service->publishForm();
    $this->orderRequest = OrderRequest::withoutGlobalScopes()->create([
        'reference' => 'REQ-2026-00001',
        'company_id' => Company::factory()->create()->id,
        'service_id' => $service->id,
        'service_form_version_id' => $service->latestFormVersion()->id,
        'answers' => [],
        'submitted_at' => now(),
    ]);
});

function newQuotation($test, array $overrides = []): Quotation
{
    return app(Quotations::class)->create($test->orderRequest, $test->counselor, quotationPayload($overrides));
}

it('keeps every quotation screen away from guests and from staff without the permission', function () {
    $quotation = newQuotation($this);

    $this->get(route('admin.order-requests.quotations.create', $this->orderRequest))->assertRedirect(route('admin.login'));

    $other = Admin::factory()->withPermissions(['blogs'])->create();
    $routes = [
        ['get', route('admin.order-requests.quotations.create', $this->orderRequest)],
        ['post', route('admin.order-requests.quotations.store', $this->orderRequest)],
        ['get', route('admin.order-requests.quotations.show', [$this->orderRequest, $quotation])],
        ['put', route('admin.order-requests.quotations.update', [$this->orderRequest, $quotation])],
        ['post', route('admin.order-requests.quotations.send', [$this->orderRequest, $quotation])],
        ['post', route('admin.order-requests.quotations.revise', [$this->orderRequest, $quotation])],
        ['put', route('admin.order-requests.quotations.wording', [$this->orderRequest, $quotation])],
        ['post', route('admin.order-requests.quotations.decide', [$this->orderRequest, $quotation])],
    ];

    foreach ($routes as [$method, $url]) {
        asAdmin($this, $other)->{$method}($url)->assertForbidden();
    }
});

it('shows the blank quotation form with the defaults and the client request', function () {
    asAdmin($this, $this->counselor)->get(route('admin.order-requests.quotations.create', $this->orderRequest))
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Quotation/Edit')
            ->where('quotation', null)
            ->where('defaults.vat_rate', 15)
            ->where('orderRequest.reference', 'REQ-2026-00001'));
});

it('saves a draft and opens it', function () {
    asAdmin($this, $this->counselor)
        ->post(route('admin.order-requests.quotations.store', $this->orderRequest), quotationPayload())
        ->assertRedirect();
    $quotation = Quotation::withoutGlobalScopes()->firstOrFail();

    asAdmin($this, $this->counselor)->get(route('admin.order-requests.quotations.show', [$this->orderRequest, $quotation]))
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Quotation/Edit')
            ->where('quotation.status', 'draft')
            ->where('version.total', '575.00')
            ->where('version.lines.0.amount', '500.00'));
});

it('shows validation errors instead of saving a bad quotation', function () {
    asAdmin($this, $this->counselor)
        ->post(route('admin.order-requests.quotations.store', $this->orderRequest), quotationPayload(['lines' => [], 'payment_terms' => [['label' => 'Half', 'percent' => 50]]]))
        ->assertSessionHasErrors(['lines', 'payment_terms']);

    expect(Quotation::withoutGlobalScopes()->count())->toBe(0);
});

it('updates the draft and refuses once it is sent', function () {
    $quotation = newQuotation($this);
    $url = route('admin.order-requests.quotations.update', [$this->orderRequest, $quotation]);

    asAdmin($this, $this->counselor)->put($url, quotationPayload(['discount_percent' => 10]))->assertSessionHas('success');

    expect($quotation->refresh()->currentVersion()->discount_amount)->toBe('50.00');

    asAdmin($this, $this->counselor)->post(route('admin.order-requests.quotations.send', [$this->orderRequest, $quotation]));

    asAdmin($this, $this->counselor)->put($url, quotationPayload())->assertSessionHasErrors('quotation');
});

it('sends a quotation within the limits', function () {
    $quotation = newQuotation($this);

    asAdmin($this, $this->counselor)
        ->post(route('admin.order-requests.quotations.send', [$this->orderRequest, $quotation]))
        ->assertSessionHas('success', 'Quotation sent to the client.');

    expect($quotation->refresh()->status)->toBe('sent');
});

it('holds a big discount for approval and lets a Super Admin decide it', function () {
    $quotation = newQuotation($this, ['discount_percent' => 20]);
    $show = route('admin.order-requests.quotations.show', [$this->orderRequest, $quotation]);

    asAdmin($this, $this->counselor)->post(route('admin.order-requests.quotations.send', [$this->orderRequest, $quotation]));
    expect($quotation->refresh()->status)->toBe('pending_approval');

    // the counselor who asked cannot approve it
    asAdmin($this, $this->counselor)->get($show)->assertInertia(fn (Assert $page) => $page->where('approval.can_decide', false));
    asAdmin($this, $this->counselor)
        ->post(route('admin.order-requests.quotations.decide', [$this->orderRequest, $quotation]), ['decision' => 'approve'])
        ->assertSessionHasErrors('quotation');

    asAdmin($this, $this->superAdmin)->get($show)->assertInertia(fn (Assert $page) => $page->where('approval.can_decide', true));
    asAdmin($this, $this->superAdmin)
        ->post(route('admin.order-requests.quotations.decide', [$this->orderRequest, $quotation]), ['decision' => 'approve', 'comment' => 'ok'])
        ->assertSessionHas('success');

    asAdmin($this, $this->counselor)->post(route('admin.order-requests.quotations.send', [$this->orderRequest, $quotation]));

    expect($quotation->refresh()->status)->toBe('sent');
});

it('lets a Super Admin reject, which sends it back to the counselor as a draft', function () {
    $quotation = newQuotation($this, ['discount_percent' => 20]);
    asAdmin($this, $this->counselor)->post(route('admin.order-requests.quotations.send', [$this->orderRequest, $quotation]));

    asAdmin($this, $this->superAdmin)
        ->post(route('admin.order-requests.quotations.decide', [$this->orderRequest, $quotation]), ['decision' => 'reject', 'comment' => 'Too much']);

    asAdmin($this, $this->counselor)
        ->post(route('admin.order-requests.quotations.send', [$this->orderRequest, $quotation]))
        ->assertSessionHas('success');

    expect($quotation->refresh()->status)->toBe('draft');
});

it('refuses a decision when nothing is waiting', function () {
    $quotation = newQuotation($this);

    asAdmin($this, $this->superAdmin)
        ->post(route('admin.order-requests.quotations.decide', [$this->orderRequest, $quotation]), ['decision' => 'approve'])
        ->assertSessionHasErrors('quotation');
});

it('starts a new version after sending and corrects wording in place', function () {
    $quotation = newQuotation($this);
    asAdmin($this, $this->counselor)->post(route('admin.order-requests.quotations.send', [$this->orderRequest, $quotation]));

    asAdmin($this, $this->counselor)
        ->put(route('admin.order-requests.quotations.wording', [$this->orderRequest, $quotation]), ['terms' => 'Fixed typo', 'notes' => null])
        ->assertSessionHas('success');

    expect($quotation->refresh()->currentVersion()->terms)->toBe('Fixed typo')
        ->and($quotation->versions()->count())->toBe(1);

    asAdmin($this, $this->counselor)
        ->post(route('admin.order-requests.quotations.revise', [$this->orderRequest, $quotation]))
        ->assertSessionHas('success');

    expect($quotation->refresh()->current_version)->toBe(2)
        ->and($quotation->status)->toBe('draft');
});

it('will not open a quotation under a different order request', function () {
    $quotation = newQuotation($this);
    $other = OrderRequest::withoutGlobalScopes()->create([
        'reference' => 'REQ-2026-00002',
        'company_id' => $this->orderRequest->company_id,
        'service_id' => $this->orderRequest->service_id,
        'service_form_version_id' => $this->orderRequest->service_form_version_id,
        'answers' => [],
        'submitted_at' => now(),
    ]);

    asAdmin($this, $this->counselor)
        ->get(route('admin.order-requests.quotations.show', [$other, $quotation]))
        ->assertNotFound();
});
