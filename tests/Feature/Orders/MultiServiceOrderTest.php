<?php

use App\Models\Category;
use App\Models\Company;
use App\Models\OrderDraft;
use App\Models\OrderRequest;
use App\Models\Service;
use App\Models\User;
use App\Support\AgencySettings;
use App\Support\Orders\OrderDrafts;

function multiService(string $name, string $slug): Service
{
    $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => $name, 'slug' => $slug, 'is_active' => true]);
    $service->fields()->create(['key' => 'brief', 'label' => 'Brief', 'type' => 'text', 'required' => true, 'position' => 0]);
    $service->publishForm();

    return $service;
}

beforeEach(function () {
    $this->drafts = app(OrderDrafts::class);
    $this->company = Company::factory()->create();
    $this->client = User::factory()->create(['email_verified_at' => now()]);
    $this->client->forceFill(['company_id' => $this->company->id])->save();
    $this->video = multiService('Video', 'video-m');
    $this->logo = multiService('Logo', 'logo-m');
    $this->main = $this->drafts->create($this->company, $this->video);
});

it('is off by default', function () {
    expect(OrderDrafts::multiServiceOn())->toBeFalse();

    $this->drafts->createCompanion($this->main, $this->logo);
})->throws(LogicException::class);

describe('when a Super Admin has switched it on', function () {
    beforeEach(fn () => AgencySettings::set('orders.multi_service', 1));
    afterEach(fn () => AgencySettings::set('orders.multi_service', 0));

    it('adds another service as a draft under the main one', function () {
        $extra = $this->drafts->createCompanion($this->main, $this->logo);

        expect($extra->parent_draft_id)->toBe($this->main->id)->and($extra->service_id)->toBe($this->logo->id);
    });

    it('does not let an extra draft have extras of its own', function () {
        $extra = $this->drafts->createCompanion($this->main, $this->logo);

        $this->drafts->createCompanion($extra, $this->video);
    })->throws(LogicException::class);

    it('stops at the most services one order can hold', function () {
        config(['orders.max_services_per_order' => 2]);
        $this->drafts->createCompanion($this->main, $this->logo);

        $this->drafts->createCompanion($this->main, $this->logo);
    })->throws(LogicException::class);

    it('hides extra drafts from the list of drafts', function () {
        $this->drafts->createCompanion($this->main, $this->logo);

        $this->actingAs($this->client)->get(route('order-drafts.index'))
            ->assertInertia(fn ($page) => $page->has('drafts', 1));
    });

    it('sends everything in one request and names the service that is not finished', function () {
        $extra = $this->drafts->createCompanion($this->main, $this->logo);
        $this->main->update(['answers' => ['brief' => 'Launch reel']]);

        $this->actingAs($this->client)->post(route('order-drafts.submit', $this->main))->assertSessionHasErrors();
        expect(OrderRequest::count())->toBe(0);

        $extra->update(['answers' => ['brief' => 'Brand mark']]);
        $this->actingAs($this->client)->post(route('order-drafts.submit', $this->main))->assertRedirect();

        $request = OrderRequest::firstOrFail();

        expect($request->service_id)->toBe($this->video->id)
            ->and($request->items)->toHaveCount(1)
            ->and($request->items->first()->service_id)->toBe($this->logo->id)
            ->and($request->items->first()->answers)->toBe(['brief' => 'Brand mark'])
            ->and(OrderDraft::query()->count())->toBe(0);
    });

    it('will not send an extra draft on its own', function () {
        $extra = $this->drafts->createCompanion($this->main, $this->logo);
        $extra->update(['answers' => ['brief' => 'x']]);

        $this->actingAs($this->client)->post(route('order-drafts.submit', $extra))->assertSessionHasErrors('draft');

        expect(OrderRequest::count())->toBe(0);
    });

    it('deletes the extra drafts with the main one', function () {
        $this->drafts->createCompanion($this->main, $this->logo);

        $this->actingAs($this->client)->delete(route('order-drafts.destroy', $this->main))->assertRedirect();

        expect(OrderDraft::query()->count())->toBe(0);
    });

    it('shows the extra services of a request to its client', function () {
        $extra = $this->drafts->createCompanion($this->main, $this->logo);
        $this->main->update(['answers' => ['brief' => 'a']]);
        $extra->update(['answers' => ['brief' => 'b']]);
        $this->actingAs($this->client)->post(route('order-drafts.submit', $this->main));
        $request = OrderRequest::firstOrFail();

        $this->actingAs($this->client)->get(route('order-requests.show', $request))
            ->assertInertia(fn ($page) => $page->has('extras', 1)->where('extras.0.service', 'Logo'));
    });
});
