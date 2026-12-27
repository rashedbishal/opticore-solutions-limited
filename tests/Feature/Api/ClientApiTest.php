<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderDraft;
use App\Models\OrderRequest;
use App\Models\Service;
use App\Models\User;
use App\Support\AgencySettings;
use App\Support\Orders\OrderDrafts;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->company = Company::factory()->create();
    $this->client = User::factory()->create(['email_verified_at' => now()]);
    $this->client->forceFill(['company_id' => $this->company->id])->save();
    $this->service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video Editing', 'slug' => 'video-api', 'is_active' => true]);
    $this->service->fields()->create(['key' => 'brief', 'label' => 'Brief', 'type' => 'text', 'required' => true, 'position' => 0]);
    $this->service->publishForm();
});

afterEach(fn () => AgencySettings::set('orders.multi_service', 0));

it('refuses calls without a token', function (string $path) {
    $this->getJson("/api/v1/{$path}")->assertUnauthorized();
})->with(['services', 'order-drafts']);

it('refuses a staff token and a client without a company', function () {
    Sanctum::actingAs(Admin::factory()->create(), ['*']);
    $this->getJson('/api/v1/services')->assertForbidden();

    $loner = User::factory()->create(['email_verified_at' => now(), 'company_id' => null]);
    Sanctum::actingAs($loner, ['*']);
    $this->getJson('/api/v1/services')->assertForbidden();
});

it('lists the services that can be ordered', function () {
    $hidden = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Hidden', 'slug' => 'hidden-api', 'is_active' => false]);
    $hidden->publishForm();
    Sanctum::actingAs($this->client, ['*']);

    $this->getJson('/api/v1/services')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.name', 'Video Editing');
});

describe('drafts', function () {
    beforeEach(fn () => Sanctum::actingAs($this->client, ['*']));

    it('starts a draft, shows its form and estimate, saves answers and sends it', function () {
        $id = $this->postJson('/api/v1/order-drafts', ['service_id' => $this->service->id])->assertCreated()->json('data.id');

        $this->getJson("/api/v1/order-drafts/{$id}")->assertOk()->assertJsonPath('data.service', 'Video Editing')->assertJsonStructure(['data' => ['form', 'estimate', 'answers']]);
        $this->putJson("/api/v1/order-drafts/{$id}", ['answers' => ['brief' => 'Launch reel']])->assertOk()->assertJsonPath('data.saved', true);
        $this->postJson("/api/v1/order-drafts/{$id}/submit")->assertCreated()->assertJsonStructure(['data' => ['reference']]);

        expect(OrderRequest::query()->count())->toBe(1)->and(OrderDraft::query()->count())->toBe(0);
    });

    it('refuses to send a draft with a required answer missing', function () {
        $id = $this->postJson('/api/v1/order-drafts', ['service_id' => $this->service->id])->json('data.id');

        $this->postJson("/api/v1/order-drafts/{$id}/submit")->assertStatus(422);
        expect(OrderRequest::query()->count())->toBe(0);
    });

    it('refuses an answer that does not fit the question', function () {
        $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Numbers', 'slug' => 'numbers-api', 'is_active' => true]);
        $service->fields()->create(['key' => 'seconds', 'label' => 'Seconds', 'type' => 'number', 'required' => true, 'position' => 0]);
        $service->publishForm();
        $id = $this->postJson('/api/v1/order-drafts', ['service_id' => $service->id])->json('data.id');

        $this->putJson("/api/v1/order-drafts/{$id}", ['answers' => ['seconds' => 'a lot']])->assertStatus(422)->assertJsonPath('saved', false);
    });

    it('refuses a service that is not available', function () {
        $this->postJson('/api/v1/order-drafts', ['service_id' => 'nope'])->assertStatus(422);
    });

    it('lists and deletes only the client\'s own drafts', function () {
        $mine = $this->postJson('/api/v1/order-drafts', ['service_id' => $this->service->id])->json('data.id');
        $otherCompany = Company::factory()->create();
        $theirs = OrderDraft::withoutGlobalScopes()->create(['company_id' => $otherCompany->id, 'service_id' => $this->service->id, 'service_form_version_id' => $this->service->latestFormVersion()->id, 'answers' => [], 'last_saved_at' => now(), 'expires_at' => now()->addDays(30)]);

        $this->getJson('/api/v1/order-drafts')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $mine);
        $this->getJson("/api/v1/order-drafts/{$theirs->id}")->assertNotFound();
        $this->putJson("/api/v1/order-drafts/{$theirs->id}", ['answers' => []])->assertNotFound();
        $this->postJson("/api/v1/order-drafts/{$theirs->id}/submit")->assertNotFound();
        $this->deleteJson("/api/v1/order-drafts/{$theirs->id}")->assertNotFound();
        $this->deleteJson("/api/v1/order-drafts/{$mine}")->assertOk();

        expect(OrderDraft::withoutGlobalScopes()->whereNull('deleted_at')->count())->toBe(1);
    });

    it('respects the limit of open drafts', function () {
        config(['orders.max_open_drafts' => 1]);
        $this->postJson('/api/v1/order-drafts', ['service_id' => $this->service->id])->assertCreated();

        $this->postJson('/api/v1/order-drafts', ['service_id' => $this->service->id])->assertStatus(422);
    });

    it('sends several services together when the Super Admin allows it', function () {
        AgencySettings::set('orders.multi_service', 1);
        $other = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Logo', 'slug' => 'logo-api', 'is_active' => true]);
        $other->fields()->create(['key' => 'brief', 'label' => 'Brief', 'type' => 'text', 'required' => true, 'position' => 0]);
        $other->publishForm();
        $main = app(OrderDrafts::class)->create($this->company, $this->service);
        $extra = app(OrderDrafts::class)->createCompanion($main, $other);
        $main->update(['answers' => ['brief' => 'a']]);
        $extra->update(['answers' => ['brief' => 'b']]);

        $this->postJson("/api/v1/order-drafts/{$main->id}/submit")->assertCreated();

        expect(OrderRequest::query()->firstOrFail()->items)->toHaveCount(1);
    });
});

describe('reviews', function () {
    beforeEach(function () {
        $this->built = projectWithTask(project: ['company_id' => $this->company->id]);
        Sanctum::actingAs($this->client, ['*']);
    });

    it('refuses a review before the project is delivered', function () {
        $this->postJson("/api/v1/projects/{$this->built['project']->id}/review", ['rating' => 5])->assertForbidden();
    });

    it('refuses a client who is not in the project room', function () {
        $this->built['project']->update(['delivered_at' => now()]);
        // (a room that already has its own client members: only they are in it)
        $other = User::factory()->create(['company_id' => $this->client->company_id]);
        DB::table('project_room_members')->insert(['project_id' => $this->built['project']->id, 'user_id' => $other->id, 'created_at' => now(), 'updated_at' => now()]);

        $this->postJson("/api/v1/projects/{$this->built['project']->id}/review", ['rating' => 5])->assertForbidden();
    });

    it('keeps one review from a client in the room and refuses a second', function () {
        $this->built['project']->update(['delivered_at' => now()]);
        DB::table('project_room_members')->insert(['project_id' => $this->built['project']->id, 'user_id' => $this->client->id, 'created_at' => now(), 'updated_at' => now()]);

        $this->postJson("/api/v1/projects/{$this->built['project']->id}/review", ['rating' => 5, 'comment' => 'Great'])->assertCreated();
        $this->postJson("/api/v1/projects/{$this->built['project']->id}/review", ['rating' => 1])->assertStatus(409);

        expect(DB::table('project_reviews')->count())->toBe(1)->and(DB::table('project_reviews')->value('rating'))->toBe(5);
    });

    it('refuses a rating out of range', function () {
        $this->built['project']->update(['delivered_at' => now()]);
        DB::table('project_room_members')->insert(['project_id' => $this->built['project']->id, 'user_id' => $this->client->id, 'created_at' => now(), 'updated_at' => now()]);

        $this->postJson("/api/v1/projects/{$this->built['project']->id}/review", ['rating' => 9])->assertStatus(422);
    });
});
