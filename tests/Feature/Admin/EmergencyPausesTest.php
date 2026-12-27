<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderDraft;
use App\Models\OrderRequest;
use App\Models\Service;
use App\Models\User;
use App\Support\EmergencyControls;
use App\Support\Orders\OrderDrafts;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->company = Company::factory()->create();
    $this->client = User::factory()->create(['email_verified_at' => now()]);
    $this->client->forceFill(['company_id' => $this->company->id])->save();
    $this->service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video', 'slug' => 'video-p', 'is_active' => true]);
    $this->service->fields()->create(['key' => 'brief', 'label' => 'Brief', 'type' => 'text', 'required' => true, 'position' => 0]);
    $this->service->publishForm();
});

afterEach(function () {
    EmergencyControls::set(EmergencyControls::REGISTRATION_PAUSED, false);
    EmergencyControls::set(EmergencyControls::ORDERS_PAUSED, false);
});

it('refuses new registrations while registration is paused', function () {
    EmergencyControls::set(EmergencyControls::REGISTRATION_PAUSED, true);

    $this->post('/register', ['name' => 'Rina Akter', 'email' => 'rina@example.test', 'password' => 'Str0ng!Passw0rd#1', 'password_confirmation' => 'Str0ng!Passw0rd#1'])->assertStatus(503);

    expect(User::query()->where('email', 'rina@example.test')->exists())->toBeFalse();
});

it('lets people register again once it is switched back on', function () {
    EmergencyControls::set(EmergencyControls::REGISTRATION_PAUSED, true);
    EmergencyControls::set(EmergencyControls::REGISTRATION_PAUSED, false);

    $this->post('/register', ['name' => 'Rina Akter', 'email' => 'rina@example.test', 'password' => 'Str0ng!Passw0rd#1', 'password_confirmation' => 'Str0ng!Passw0rd#1'])->assertRedirect();

    expect(User::query()->where('email', 'rina@example.test')->exists())->toBeTrue();
});

it('refuses starting a new order while new orders are paused', function () {
    EmergencyControls::set(EmergencyControls::ORDERS_PAUSED, true);

    $this->actingAs($this->client)->post(route('order-drafts.store'), ['service_id' => $this->service->id])->assertStatus(503);

    expect(OrderDraft::query()->count())->toBe(0);
});

it('refuses sending a draft while new orders are paused, but keeps the saved draft', function () {
    $draft = app(OrderDrafts::class)->create($this->company, $this->service);
    $draft->update(['answers' => ['brief' => 'Launch reel']]);
    EmergencyControls::set(EmergencyControls::ORDERS_PAUSED, true);

    $this->actingAs($this->client)->post(route('order-drafts.submit', $draft))->assertStatus(503);

    expect(OrderDraft::query()->count())->toBe(1)->and(OrderRequest::query()->count())->toBe(0);
});

it('still lets a client keep working on a saved draft while orders are paused', function () {
    $draft = app(OrderDrafts::class)->create($this->company, $this->service);
    EmergencyControls::set(EmergencyControls::ORDERS_PAUSED, true);

    $this->actingAs($this->client)->putJson(route('order-drafts.update', $draft), ['answers' => ['brief' => 'Still typing']])->assertOk();

    expect($draft->refresh()->answers)->toBe(['brief' => 'Still typing']);
});

it('pauses new orders in the mobile API too, with a plain message', function () {
    EmergencyControls::set(EmergencyControls::ORDERS_PAUSED, true);
    Sanctum::actingAs($this->client, ['*']);

    $this->postJson('/api/v1/order-drafts', ['service_id' => $this->service->id])->assertStatus(423)->assertJsonPath('message', fn ($m) => str_contains($m, 'paused'));
});

it('lets the mother admin switch the two pauses', function () {
    $mother = Admin::factory()->create(['is_super_admin' => true, 'full_access' => true]);

    $this->actingAs($mother, 'admin')->post(route('admin.emergency.toggle'), ['switch' => 'registration', 'on' => true, 'reason' => 'Test'])->assertRedirect();
    $this->actingAs($mother, 'admin')->post(route('admin.emergency.toggle'), ['switch' => 'orders', 'on' => true, 'reason' => 'Test'])->assertRedirect();

    expect(EmergencyControls::on(EmergencyControls::REGISTRATION_PAUSED))->toBeTrue()
        ->and(EmergencyControls::on(EmergencyControls::ORDERS_PAUSED))->toBeTrue();
});

it('keeps the switches from everyone but the mother admin', function () {
    $fullAccess = Admin::factory()->fullAccess()->create();

    $this->actingAs($fullAccess, 'admin')->post(route('admin.emergency.toggle'), ['switch' => 'registration', 'on' => true])->assertForbidden();

    expect(EmergencyControls::on(EmergencyControls::REGISTRATION_PAUSED))->toBeFalse();
});
