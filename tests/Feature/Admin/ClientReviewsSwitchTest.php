<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\ClientReview;
use App\Models\PortfolioSubCategory;
use App\Models\SiteSetting;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->category = Category::factory()->create(['slug' => 'rev-cat', 'is_active' => true]);
    $this->sub = PortfolioSubCategory::factory()->create(['category_slug' => 'rev-cat', 'slug' => 'rev-sub']);
    $this->other = PortfolioSubCategory::factory()->create(['category_slug' => 'rev-cat', 'slug' => 'rev-other']);
    SiteSetting::forgetCache();
});

function reviewFor(PortfolioSubCategory $sub, array $extra = []): ClientReview
{
    return ClientReview::factory()->create(array_merge(['sub_category_id' => $sub->id, 'category_slug' => $sub->category_slug], $extra));
}

function motherForReviews(): Admin
{
    return Admin::factory()->create(['is_super_admin' => true]);
}

it('shows no reviews on a sub category page while the switch is off', function () {
    reviewFor($this->sub);

    $this->get('/services/rev-cat/rev-sub')
        ->assertInertia(fn (Assert $page) => $page->where('reviews', []));
});

it('shows that sub category\'s reviews, in the Review Control order, once the switch is on', function () {
    reviewFor($this->sub, ['username' => 'Second', 'sort_order' => 2, 'comment' => 'Good']);
    reviewFor($this->sub, ['username' => 'First', 'sort_order' => 1, 'comment' => 'Great']);
    reviewFor($this->other, ['username' => 'Elsewhere']);

    $this->actingAs(motherForReviews(), 'admin')->put(route('admin.website-settings.reviews'), ['show_reviews' => true])->assertSessionHas('success');
    auth('admin')->logout();

    $this->get('/services/rev-cat/rev-sub')
        ->assertInertia(fn (Assert $page) => $page
            ->has('reviews', 2)
            ->where('reviews.0.name', 'First')
            ->where('reviews.1.name', 'Second')
            // only what the page shows: never the account behind a review
            ->missing('reviews.0.user_id')
            ->missing('reviews.0.task_id'));
});

it('shows no section for a sub category that has no reviews, even when the switch is on', function () {
    reviewFor($this->other);
    SiteSetting::current()->forceFill(['show_reviews' => true])->save();
    SiteSetting::forgetCache();

    $this->get('/services/rev-cat/rev-sub')
        ->assertInertia(fn (Assert $page) => $page->where('reviews', []));
});

it('hides the reviews again when the switch is turned off', function () {
    reviewFor($this->sub);
    $this->actingAs(motherForReviews(), 'admin')->put(route('admin.website-settings.reviews'), ['show_reviews' => true]);
    $this->put(route('admin.website-settings.reviews'), ['show_reviews' => false])->assertSessionHas('success');
    auth('admin')->logout();

    $this->get('/services/rev-cat/rev-sub')
        ->assertInertia(fn (Assert $page) => $page->where('reviews', []));
});

it('lets only the mother admin change the switch', function () {
    $editor = Admin::factory()->withPermissions(['website-settings'])->create(['is_super_admin' => false]);

    $this->actingAs($editor, 'admin')
        ->put(route('admin.website-settings.reviews'), ['show_reviews' => true])
        ->assertForbidden();

    expect(SiteSetting::current()->show_reviews)->toBeFalse();
});

it('does not let the general settings form change the switch', function () {
    $editor = Admin::factory()->withPermissions(['website-settings'])->create(['is_super_admin' => false]);

    $this->actingAs($editor, 'admin')
        ->put(route('admin.website-settings.update'), ['contact_email' => 'a@b.co', 'show_reviews' => true])
        ->assertSessionHasNoErrors();

    expect(SiteSetting::current()->fresh()->show_reviews)->toBeFalse();
});

it('shows the switch to the mother admin only', function () {
    $this->actingAs(motherForReviews(), 'admin')->get(route('admin.website-settings.index'))
        ->assertInertia(fn (Assert $page) => $page->where('canSwitchReviews', true)->where('showReviews', false));
    auth('admin')->logout();

    $editor = Admin::factory()->withPermissions(['website-settings'])->create(['is_super_admin' => false]);
    $this->actingAs($editor, 'admin')->get(route('admin.website-settings.index'))
        ->assertInertia(fn (Assert $page) => $page->where('canSwitchReviews', false));
});

it('refuses a switch value that is not on or off', function () {
    $this->actingAs(motherForReviews(), 'admin')
        ->put(route('admin.website-settings.reviews'), ['show_reviews' => 'maybe'])
        ->assertInvalid(['show_reviews']);
});

it('accepts only web addresses for the social links and map links', function (string $address, bool $accepted) {
    $editor = Admin::factory()->withPermissions(['website-settings'])->create(['is_super_admin' => false]);

    $response = $this->actingAs($editor, 'admin')->put(route('admin.website-settings.update'), ['social_facebook' => $address]);

    $accepted ? $response->assertSessionHasNoErrors() : $response->assertInvalid(['social_facebook']);
})->with([
    ['https://facebook.com/opticore', true],
    ['http://facebook.com/opticore', true],
    ['ftp://files.example.com/x', false],
    ['javascript:alert(1)', false],
]);
