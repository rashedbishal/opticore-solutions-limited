<?php

use App\Mail\OrderDraftReminderMail;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderDraft;
use App\Models\Scopes\CompanyScope;
use App\Models\Service;
use App\Models\User;
use Illuminate\Support\Facades\Mail;

function publishedService(string $slug = 'video-editing'): Service
{
    $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video Editing', 'slug' => $slug]);
    $service->fields()->create(['key' => 'platform', 'label' => 'Platform', 'type' => 'choice', 'required' => true, 'position' => 0, 'options' => [['value' => 'ig', 'label' => 'Instagram'], ['value' => 'yt', 'label' => 'YouTube']]]);
    $service->fields()->create(['key' => 'brief', 'label' => 'Brief', 'type' => 'text', 'required' => true, 'position' => 1]);
    $service->publishForm();

    return $service;
}

function clientOf(Company $company, array $attributes = []): User
{
    $user = User::factory()->create($attributes);
    $user->forceFill(['company_id' => $company->id])->save();

    return $user;
}

beforeEach(function () {
    $this->company = Company::factory()->create();
    $this->client = clientOf($this->company);
    $this->service = publishedService();
});

it('starts a draft for a published service and opens it', function () {
    $this->actingAs($this->client)
        ->post(route('order-drafts.store'), ['service_id' => $this->service->id])
        ->assertRedirect();

    $draft = OrderDraft::firstOrFail();

    expect($draft->company_id)->toBe($this->company->id)
        ->and($draft->expires_at->isFuture())->toBeTrue();

    $this->actingAs($this->client)->get(route('order-drafts.show', $draft))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('OrderDrafts/Show')->has('form.fields', 2));
});

it('keeps drafts away from unverified clients and guests', function () {
    $this->get(route('order-drafts.index'))->assertRedirect(route('login'));

    $unverified = clientOf($this->company, ['email_verified_at' => null]);
    $this->actingAs($unverified)->get(route('order-drafts.index'))->assertRedirect(route('verification.notice'));
});

it('does not offer a service with no published form', function () {
    $draftless = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Logo', 'slug' => 'logo']);

    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $draftless->id])
        ->assertSessionHasErrors('service_id');

    expect(OrderDraft::count())->toBe(0);
});

it('does not offer an inactive service', function () {
    $this->service->update(['is_active' => false]);

    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id])
        ->assertSessionHasErrors('service_id');
});

it('stops a company at the open draft limit', function () {
    config(['orders.max_open_drafts' => 2]);

    foreach (range(1, 2) as $_) {
        $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id]);
    }

    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id])
        ->assertSessionHasErrors('service_id');

    expect(OrderDraft::count())->toBe(2);
});

it('autosaves partial answers and pushes the expiry out', function () {
    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id]);
    $draft = OrderDraft::firstOrFail();
    $draft->forceFill(['expires_at' => now()->addDays(2), 'reminded_day_23_at' => now()])->save();

    $this->actingAs($this->client)
        ->putJson(route('order-drafts.update', $draft), ['answers' => ['platform' => 'ig']])
        ->assertOk()
        ->assertJson(['saved' => true]);

    $draft->refresh();

    expect($draft->answers)->toBe(['platform' => 'ig'])
        ->and($draft->expires_at->diffInDays(now(), true))->toBeGreaterThan(29)
        ->and($draft->reminded_day_23_at)->toBeNull();
});

it('refuses answers that do not fit the form and saves nothing', function () {
    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id]);
    $draft = OrderDraft::firstOrFail();

    $this->actingAs($this->client)
        ->putJson(route('order-drafts.update', $draft), ['answers' => ['platform' => 'tiktok']])
        ->assertStatus(422)
        ->assertJsonPath('errors.platform', fn ($message) => is_string($message));

    expect($draft->fresh()->answers)->toBe([]);
});

it('never shows or changes another company draft', function () {
    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id]);
    $draft = OrderDraft::firstOrFail();

    $stranger = clientOf(Company::factory()->create());

    $this->actingAs($stranger)->get(route('order-drafts.show', $draft))->assertNotFound();
    $this->actingAs($stranger)->putJson(route('order-drafts.update', $draft), ['answers' => []])->assertNotFound();
    $this->actingAs($stranger)->delete(route('order-drafts.destroy', $draft))->assertNotFound();
    $this->actingAs($stranger)->get(route('order-drafts.index'))
        ->assertInertia(fn ($page) => $page->has('drafts', 0));

    expect(OrderDraft::withoutGlobalScopes()->count())->toBe(1);
});

it('moves a draft to a newer form and drops answers that no longer fit', function () {
    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id]);
    $draft = OrderDraft::firstOrFail();
    $this->actingAs($this->client)->putJson(route('order-drafts.update', $draft), ['answers' => ['platform' => 'yt', 'brief' => 'Launch reel']]);

    // staff replace the platform options and publish version 2
    $this->service->fields()->where('key', 'platform')->update(['options' => json_encode([['value' => 'ig', 'label' => 'Instagram'], ['value' => 'fb', 'label' => 'Facebook']])]);
    $second = $this->service->publishForm();

    $this->actingAs($this->client)->get(route('order-drafts.show', $draft))
        ->assertInertia(fn ($page) => $page->where('droppedAnswers', ['platform']));

    $draft->refresh();

    expect($draft->service_form_version_id)->toBe($second->id)
        ->and($draft->answers)->toBe(['brief' => 'Launch reel']);
});

it('moves an untouched draft to a newer form without dropping anything', function () {
    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id]);
    $draft = OrderDraft::firstOrFail();
    $this->service->fields()->create(['key' => 'deadline', 'label' => 'Deadline', 'type' => 'date', 'position' => 2]);
    $this->service->publishForm();

    $this->actingAs($this->client)->get(route('order-drafts.show', $draft))
        ->assertInertia(fn ($page) => $page->where('droppedAnswers', [])->has('form.fields', 3));
});

it('deletes a draft into the recycle bin', function () {
    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id]);
    $draft = OrderDraft::firstOrFail();

    $this->actingAs($this->client)->delete(route('order-drafts.destroy', $draft))->assertRedirect(route('order-drafts.index'));

    expect(OrderDraft::count())->toBe(0)
        ->and(OrderDraft::withoutGlobalScopes()->withTrashed()->count())->toBe(1);
});

it('lists services and the open drafts for the client', function () {
    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id]);

    $this->actingAs($this->client)->get(route('order-drafts.index'))
        ->assertInertia(fn ($page) => $page->component('OrderDrafts/Index')->has('drafts', 1)->has('services', 1));
});

it('reminds on day 23 and day 29 once each and removes expired drafts', function () {
    Mail::fake();
    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id]);
    $draft = OrderDraft::firstOrFail();

    $this->travel(22)->days();
    $this->artisan('orders:expire-drafts');
    Mail::assertNothingQueued();

    $this->travel(1)->days(); // day 23
    $this->artisan('orders:expire-drafts');
    Mail::assertQueued(OrderDraftReminderMail::class, 1);

    $this->artisan('orders:expire-drafts'); // same day: not again
    Mail::assertQueued(OrderDraftReminderMail::class, 1);

    $this->travel(6)->days(); // day 29
    $this->artisan('orders:expire-drafts');
    Mail::assertQueued(OrderDraftReminderMail::class, 2);

    $this->travel(2)->days(); // day 31
    $this->artisan('orders:expire-drafts');

    expect(OrderDraft::withoutGlobalScope(CompanyScope::class)->count())->toBe(0)
        ->and(OrderDraft::withoutGlobalScopes()->count())->toBe(1);
});
