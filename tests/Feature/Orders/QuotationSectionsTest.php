<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderRequest;
use App\Models\Service;
use App\Support\Projects\Deliverables;
use App\Support\Quotations\Quotations;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

function sectionContent(array $extra = []): array
{
    return array_merge([
        'currency' => 'BDT',
        'lines' => [['description' => 'Video editing', 'quantity' => 1, 'unit_price' => 1000]],
        'payment_terms' => [['label' => 'Full payment', 'percent' => 100]],
    ], $extra);
}

beforeEach(function () {
    $this->company = Company::factory()->create();
    $this->service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video Editing', 'slug' => 'video-editing', 'is_active' => true]);
    $this->service->publishForm();
    $this->request = OrderRequest::withoutGlobalScopes()->create([
        'reference' => 'REQ-2026-09001', 'company_id' => $this->company->id, 'service_id' => $this->service->id,
        'service_form_version_id' => $this->service->latestFormVersion()->id, 'answers' => [], 'submitted_at' => now(),
    ]);
    $this->counselor = Admin::factory()->withPermissions(['order-requests'])->create();
});

it('keeps scope, deliverables, assumptions, exclusions and revisions on the version', function () {
    $quotation = app(Quotations::class)->create($this->request, $this->counselor, sectionContent([
        'scope' => 'Edit one 20 second reel',
        'deliverables_text' => '1 MP4, 1080p',
        'assumptions' => 'Footage arrives by Monday',
        'exclusions' => 'Music licensing',
        'revisions_included' => 3,
    ]));

    $version = $quotation->versions()->firstOrFail();

    expect($version->getAttribute('scope'))->toBe('Edit one 20 second reel')
        ->and($version->getAttribute('deliverables_text'))->toBe('1 MP4, 1080p')
        ->and($version->getAttribute('assumptions'))->toBe('Footage arrives by Monday')
        ->and($version->getAttribute('exclusions'))->toBe('Music licensing')
        ->and($version->getAttribute('revisions_included'))->toBe(3);
});

it('leaves the sections empty when none are given', function () {
    $version = app(Quotations::class)->create($this->request, $this->counselor, sectionContent())->versions()->firstOrFail();

    expect($version->getAttribute('scope'))->toBeNull()->and($version->getAttribute('revisions_included'))->toBeNull();
});

it('refuses a revisions number that is out of range', function () {
    app(Quotations::class)->create($this->request, $this->counselor, sectionContent(['revisions_included' => 99]));
})->throws(ValidationException::class);

it('does not change the sections when only the wording of a sent quotation is fixed', function () {
    $quotations = app(Quotations::class);
    $quotation = $quotations->create($this->request, $this->counselor, sectionContent(['scope' => 'Original scope', 'notes' => 'old note']));
    $quotation->versions()->update(['sent_at' => now(), 'valid_until' => now()->addDays(10)]);
    $quotation->update(['status' => 'sent']);

    $quotations->updateWording($quotation->refresh(), ['notes' => 'new note', 'scope' => 'Sneaky change']);

    $version = $quotation->versions()->firstOrFail();

    expect($version->notes)->toBe('new note')->and($version->getAttribute('scope'))->toBe('Original scope');
});

it('sets a new deliverable\'s included revisions from the quotation the client approved', function () {
    $quotation = app(Quotations::class)->create($this->request, $this->counselor, sectionContent(['revisions_included' => 4]));
    $built = projectWithTask();
    DB::table('service_orders')->where('id', $built['order'])->update(['quotation_version_id' => $quotation->versions()->firstOrFail()->id]);

    $deliverable = app(Deliverables::class)->create($built['project']->refresh(), 'Final reel', null);

    expect((int) $deliverable->refresh()->getAttribute('included_revisions'))->toBe(4);
});

it('uses the usual two revisions when the quotation did not say', function () {
    $quotation = app(Quotations::class)->create($this->request, $this->counselor, sectionContent());
    $built = projectWithTask();
    DB::table('service_orders')->where('id', $built['order'])->update(['quotation_version_id' => $quotation->versions()->firstOrFail()->id]);

    $deliverable = app(Deliverables::class)->create($built['project']->refresh(), 'Final reel', null);

    expect((int) $deliverable->refresh()->getAttribute('included_revisions'))->toBe(2);
});

it('starts a new quotation with one line per requested service', function () {
    $logo = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Logo Design', 'slug' => 'logo-design', 'is_active' => true]);
    $logo->publishForm();
    $this->request->items()->create(['service_id' => $logo->id, 'service_form_version_id' => $logo->latestFormVersion()->id, 'answers' => []]);

    $this->actingAs($this->counselor, 'admin')->get(route('admin.order-requests.quotations.create', $this->request))
        ->assertInertia(fn (Assert $page) => $page->where('defaults.lines', [
            ['description' => 'Video Editing', 'quantity' => 1, 'unit_price' => 0],
            ['description' => 'Logo Design', 'quantity' => 1, 'unit_price' => 0],
        ]));
});

it('starts a single-service request with one line', function () {
    $this->actingAs($this->counselor, 'admin')->get(route('admin.order-requests.quotations.create', $this->request))
        ->assertInertia(fn (Assert $page) => $page->has('defaults.lines', 1)->where('defaults.lines.0.description', 'Video Editing'));
});
