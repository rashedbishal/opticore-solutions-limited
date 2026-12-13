<?php

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Company;
use App\Models\OrderDraft;
use App\Models\Service;
use App\Models\User;
use App\Support\Clients\ClientFeatures;
use App\Support\Clients\CompanyMerge;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    $this->staff = Admin::factory()->withPermissions(['companies'])->create();
    $this->company = Company::factory()->create();
    $this->client = User::factory()->create(['email_verified_at' => now()]);
    $this->client->forceFill(['company_id' => $this->company->id])->save();
});

describe('switching client features off', function () {
    it('saves the list and reads it back', function () {
        $this->actingAs($this->staff, 'admin')->put(route('admin.companies.features', $this->company->id), ['disabled' => ['meetings', 'promotions']])->assertRedirect();

        expect(ClientFeatures::disabled($this->company->id))->toBe(['meetings', 'promotions'])
            ->and(ClientFeatures::off($this->company->id, 'meetings'))->toBeTrue()
            ->and(ClientFeatures::off($this->company->id, 'ordering'))->toBeFalse()
            ->and(ClientFeatures::off(null, 'meetings'))->toBeFalse();
    });

    it('refuses a feature that does not exist, and reviews cannot be switched off at all', function () {
        $put = fn (array $d) => $this->actingAs($this->staff, 'admin')->put(route('admin.companies.features', $this->company->id), ['disabled' => $d]);

        $put(['reviews'])->assertSessionHasErrors('disabled.0');
        $put(['nonsense'])->assertSessionHasErrors('disabled.0');
        expect(array_keys(ClientFeatures::FEATURES))->not->toContain('reviews');
    });

    it('stops the client reaching a page of a switched-off feature, and leaves other pages', function () {
        $this->company->forceFill(['disabled_features' => json_encode(['ordering'])])->save();

        $this->actingAs($this->client)->get(route('order-drafts.index'))->assertForbidden();
        $this->actingAs($this->client)->get(route('dashboard'))->assertOk();
    });

    it('only hides the promotional prompts for the Remove Ads switch, blocking no page', function () {
        expect(ClientFeatures::FEATURES['promotions']['paths'])->toBe([]);
    });

    it('is for staff with the companies permission only', function () {
        $other = Admin::factory()->withPermissions(['blogs'])->create();

        $this->actingAs($other, 'admin')->put(route('admin.companies.features', $this->company->id), ['disabled' => ['meetings']])->assertForbidden();

        expect(ClientFeatures::disabled($this->company->id))->toBe([]);
    });
});

describe('suspending a company', function () {
    it('needs a reason, keeps the data and blocks the client', function () {
        $url = route('admin.companies.suspend', $this->company->id);

        $this->actingAs($this->staff, 'admin')->post($url, [])->assertSessionHasErrors('reason');
        $this->actingAs($this->staff, 'admin')->post($url, ['reason' => 'unpaid'])->assertRedirect();

        $this->company->refresh();

        expect($this->company->status)->toBe('suspended')->and($this->company->suspension_reason)->toBe('unpaid')->and(User::query()->whereKey($this->client->id)->exists())->toBeTrue();
    });

    it('can be reinstated', function () {
        $this->company->suspend('x');

        $this->actingAs($this->staff, 'admin')->post(route('admin.companies.reinstate', $this->company->id))->assertRedirect();

        expect($this->company->refresh()->status)->toBe('active');
    });
});

describe('merging two companies', function () {
    beforeEach(function () {
        $this->keep = Company::factory()->create(['name' => 'Green Homes Ltd']);
    });

    it('moves the duplicate\'s records to the one kept and suspends the duplicate', function () {
        $service = Service::create(['category_id' => Category::factory()->create()->id, 'name' => 'Video', 'slug' => 'video-merge', 'is_active' => true]);
        $service->publishForm();
        $draft = OrderDraft::withoutGlobalScopes()->create(['company_id' => $this->company->id, 'service_id' => $service->id, 'service_form_version_id' => $service->latestFormVersion()->id, 'answers' => [], 'last_saved_at' => now(), 'expires_at' => now()->addDay()]);

        $moved = app(CompanyMerge::class)->merge($this->company, $this->keep);

        expect($moved)->toHaveKey('order_drafts')
            ->and($draft->refresh()->company_id)->toBe($this->keep->id)
            ->and($this->company->refresh()->status)->toBe('suspended')
            ->and($this->company->suspension_reason)->toContain('Green Homes Ltd');
    });

    it('refuses to merge a company into itself', function () {
        app(CompanyMerge::class)->merge($this->company, $this->company);
    })->throws(ValidationException::class);

    it('writes a merge entry in the audit log', function () {
        app(CompanyMerge::class)->merge($this->company, $this->keep);

        expect(AuditLog::query()->where('action', 'merged')->where('auditable_id', $this->company->id)->exists())->toBeTrue();
    });
});

describe('who sees which company', function () {
    it('hides a company taken by another counselor from staff without wide access', function () {
        $this->company->forceFill(['counselor_admin_id' => Admin::factory()->create()->getKey()])->save();

        $this->actingAs($this->staff, 'admin')->put(route('admin.companies.features', $this->company->id), ['disabled' => []])->assertNotFound();
    });
});
