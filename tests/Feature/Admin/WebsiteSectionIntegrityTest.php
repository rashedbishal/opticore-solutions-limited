<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\OrderRequest;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use App\Support\Checkout\ServiceCheckout;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->admin = Admin::factory()->create();
    $this->category = Category::factory()->create(['slug' => 'probe-cat']);
});

function probeService(Category $category, ?PortfolioSubCategory $sub = null, array $extra = []): Service
{
    return Service::create(array_merge([
        'category_id' => $category->id,
        'sub_category_id' => $sub?->id,
        'name' => 'Basic',
        'slug' => ($sub?->slug ?? 'x').'-basic',
        'price' => '100',
        'is_active' => true,
    ], $extra));
}

it('keeps a category that still has a service, and its services with it', function () {
    $service = probeService($this->category);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.destroy', $this->category))
        ->assertSessionHas('error');

    expect(Category::find($this->category->id))->not->toBeNull()
        ->and(Service::find($service->id))->not->toBeNull();
});

it('lets a category go once it has no services', function () {
    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.destroy', $this->category))
        ->assertSessionHas('success');

    expect(Category::find($this->category->id))->toBeNull();
});

it('lets a category go when its only services were removed and nothing ordered them', function () {
    probeService($this->category)->delete();

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.destroy', $this->category))
        ->assertSessionHas('success');

    expect(Category::find($this->category->id))->toBeNull();
});

it('keeps a category whose removed service still has orders', function () {
    $service = probeService($this->category);
    // (the order's company and form version are not what is being tested, so foreign keys are relaxed for this test)
    DB::statement('SET session_replication_role = replica');
    insertRow('order_requests', ['id' => (string) Str::ulid(), 'service_id' => $service->id], 'pgsql');
    DB::statement('SET session_replication_role = DEFAULT');
    $service->delete();

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.destroy', $this->category))
        ->assertSessionHas('error');

    expect(Category::find($this->category->id))->not->toBeNull()
        ->and(OrderRequest::count())->toBe(1);
});

it('keeps a sub category that still has a service', function () {
    $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'probe-cat', 'slug' => 'probe-sub']);
    $service = probeService($this->category, $sub);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.sub-categories.destroy', $sub))
        ->assertSessionHas('error');

    expect(PortfolioSubCategory::find($sub->id))->not->toBeNull()
        ->and($service->fresh()->sub_category_id)->toBe($sub->id);
});

it('deletes a sub category that has no services', function () {
    $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'probe-cat', 'slug' => 'probe-sub']);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.sub-categories.destroy', $sub))
        ->assertSessionHas('success');

    expect(PortfolioSubCategory::find($sub->id))->toBeNull();
});

it('moves the services along when a sub category moves to another category', function () {
    $other = Category::factory()->create(['slug' => 'probe-other']);
    $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'probe-cat', 'slug' => 'probe-sub']);
    $service = probeService($this->category, $sub);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.sub-categories.update', $sub), ['category_slug' => 'probe-other', 'name' => $sub->name, 'slug' => 'probe-sub'])
        ->assertSessionHasNoErrors();

    expect($sub->fresh()->category_slug)->toBe('probe-other')
        ->and($service->fresh()->category_id)->toBe($other->id);
});

it('refuses a sub category whose final address is taken, whether typed or made from the name', function () {
    PortfolioSubCategory::factory()->create(['category_slug' => 'probe-cat', 'name' => 'Video Editing', 'slug' => 'video-editing']);

    // no address typed: it comes from the name
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.store'), ['category_slug' => 'probe-cat', 'name' => 'Video Editing'])
        ->assertInvalid(['slug']);

    // typed in another spelling that becomes the same address
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.store'), ['category_slug' => 'probe-cat', 'name' => 'Other', 'slug' => 'Video Editing'])
        ->assertInvalid(['slug']);

    expect(PortfolioSubCategory::where('slug', 'video-editing')->count())->toBe(1);
});

it('still creates a sub category with a new name and saves its clean address', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.store'), ['category_slug' => 'probe-cat', 'name' => 'Brand New Thing'])
        ->assertSessionHasNoErrors();

    expect(PortfolioSubCategory::where('slug', 'brand-new-thing')->exists())->toBeTrue();
});

it('accepts only a plain amount as a service price', function (string $price, bool $accepted) {
    $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'probe-cat', 'slug' => 'probe-sub']);

    $response = $this->actingAs($this->admin, 'admin')->post(route('admin.services.store'), [
        'category_id' => $this->category->id,
        'sub_category_id' => $sub->id,
        'name' => 'Basic',
        'price' => $price,
        'is_active' => true,
    ]);

    $accepted ? $response->assertSessionHasNoErrors() : $response->assertInvalid(['price']);
})->with([
    ['120', true],
    ['120.50', true],
    ['50-80', false],
    ['abc', false],
    ['$50', false],
    ['1,200', false],
    ['50.5.5', false],
]);

it('never charges a sum other than the plain amount', function (string $price, float $charged) {
    expect(ServiceCheckout::usd(new Service(['price' => $price])))->toBe($charged);
})->with([
    ['120', 120.0],
    ['$1,200.50', 1200.5],
    ['50-80', 0.0],
    ['abc', 0.0],
    ['', 0.0],
]);
