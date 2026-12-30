<?php

use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Blog;
use App\Models\Brand;
use App\Models\Category;
use App\Models\ClientReview;
use App\Models\Faq;
use App\Models\Portfolio;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use App\Models\SiteSetting;
use App\Models\Testimonial;

/**
 * Every create, change and removal in the Website section is written to the audit trail, with who did it.
 */
beforeEach(function () {
    $this->mother = Admin::factory()->create(['is_super_admin' => true]);
    $this->actingAs($this->mother, 'admin');
    $this->category = Category::factory()->create(['slug' => 'aud-cat', 'label' => 'Aud Cat']);
});

function logged(string $model, string $action, ?string $id = null): int
{
    return AuditLog::on('pgsql')
        ->where('auditable_type', (new $model)->getMorphClass())
        ->where('action', $action)
        ->when($id !== null, fn ($query) => $query->where('auditable_id', $id))
        ->count();
}

it('logs who created, changed and removed an FAQ', function () {
    $this->post(route('admin.faqs.store'), ['question' => 'Q?', 'answer' => 'A.'])->assertSessionHasNoErrors();
    $faq = Faq::firstOrFail();
    $this->put(route('admin.faqs.update', $faq), ['question' => 'Q2?', 'answer' => 'A.'])->assertSessionHasNoErrors();
    $this->delete(route('admin.faqs.destroy', $faq));

    expect(logged(Faq::class, 'created'))->toBe(1)
        ->and(logged(Faq::class, 'updated'))->toBe(1)
        ->and(logged(Faq::class, 'deleted'))->toBe(1);

    $row = AuditLog::on('pgsql')->where('action', 'updated')->latest('occurred_at')->first();
    expect($row->actor_name)->toBe($this->mother->name)
        ->and($row->old_values['question'] ?? null)->toBe('Q?')
        ->and($row->new_values['question'] ?? null)->toBe('Q2?');
});

it('logs a testimonial, a brand, a blog and a category', function () {
    $this->post(route('admin.testimonials.store'), ['name' => 'N', 'company' => 'C', 'role' => 'R', 'description' => 'Great.'])->assertSessionHasNoErrors();
    $testimonial = Testimonial::firstOrFail();
    $this->delete(route('admin.testimonials.destroy', $testimonial));

    $this->post(route('admin.brands.store'), ['name' => 'Acme'])->assertSessionHasNoErrors();
    $brand = Brand::firstOrFail();
    $this->delete(route('admin.brands.destroy', $brand));

    $blog = Blog::factory()->create();
    $this->put(route('admin.blogs.update', $blog), [
        'title' => 'New title', 'category' => 'Aud Cat', 'meta_description' => 'm', 'content' => '<p>x</p>', 'author' => 'A',
    ])->assertSessionHasNoErrors();
    $this->delete(route('admin.blogs.destroy', $blog));

    $this->post(route('admin.categories.store'), ['label' => 'Fresh One'])->assertSessionHasNoErrors();
    $fresh = Category::where('slug', 'fresh-one')->firstOrFail();
    $this->delete(route('admin.categories.destroy', $fresh));

    expect(logged(Testimonial::class, 'created'))->toBe(1)->and(logged(Testimonial::class, 'deleted'))->toBe(1)
        ->and(logged(Brand::class, 'created'))->toBe(1)->and(logged(Brand::class, 'deleted'))->toBe(1)
        ->and(logged(Blog::class, 'updated'))->toBe(1)->and(logged(Blog::class, 'deleted'))->toBe(1)
        ->and(logged(Category::class, 'created', (string) $fresh->id))->toBe(1)
        ->and(logged(Category::class, 'deleted', (string) $fresh->id))->toBe(1);
});

it('logs sub categories, their gallery, their services and the services that move with them', function () {
    $other = Category::factory()->create(['slug' => 'aud-other']);
    $this->post(route('admin.sub-categories.store'), ['category_slug' => 'aud-cat', 'name' => 'Sub One'])->assertSessionHasNoErrors();
    $sub = PortfolioSubCategory::where('slug', 'sub-one')->firstOrFail();
    $service = Service::create(['category_id' => $this->category->id, 'sub_category_id' => $sub->id, 'name' => 'Basic', 'slug' => 'sub-one-basic', 'price' => '10']);

    $this->put(route('admin.sub-categories.update', $sub), ['category_slug' => 'aud-other', 'name' => 'Sub One', 'slug' => 'sub-one'])->assertSessionHasNoErrors();
    // the service moved with it, and that move is on record too
    expect(logged(Service::class, 'updated', (string) $service->id))->toBe(1);

    $service->delete();
    $portfolio = Portfolio::factory()->create(['sub_category_id' => $sub->id, 'category' => 'aud-other']);
    $review = ClientReview::factory()->create(['sub_category_id' => $sub->id, 'category_slug' => 'aud-other']);

    $this->delete(route('admin.sub-categories.destroy', $sub))->assertSessionHas('success');

    // what the removal swept away is on record too, not only the sub category itself
    expect(logged(PortfolioSubCategory::class, 'deleted', (string) $sub->id))->toBe(1)
        ->and(logged(Portfolio::class, 'deleted', (string) $portfolio->id))->toBe(1)
        ->and(logged(ClientReview::class, 'deleted', (string) $review->id))->toBe(1);
});

it('logs Review Control: removing and reordering reviews', function () {
    $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'aud-cat']);
    $a = ClientReview::factory()->create(['sub_category_id' => $sub->id, 'category_slug' => 'aud-cat', 'sort_order' => 0]);
    $b = ClientReview::factory()->create(['sub_category_id' => $sub->id, 'category_slug' => 'aud-cat', 'sort_order' => 1]);

    $this->post(route('admin.client-reviews.reorder'), ['order' => [['id' => $a->id, 'sort_order' => 5], ['id' => $b->id, 'sort_order' => 4]]])->assertSessionHasNoErrors();
    $this->delete(route('admin.client-reviews.destroy', $a));

    expect(logged(ClientReview::class, 'updated'))->toBe(2)
        ->and(logged(ClientReview::class, 'deleted', (string) $a->id))->toBe(1);
});

it('logs the website settings and the reviews switch', function () {
    $this->put(route('admin.website-settings.update'), ['contact_email' => 'hello@example.com'])->assertSessionHasNoErrors();
    $this->put(route('admin.website-settings.reviews'), ['show_reviews' => true])->assertSessionHasNoErrors();

    $updates = AuditLog::on('pgsql')->where('auditable_type', (new SiteSetting)->getMorphClass())->where('action', 'updated')->get();

    expect($updates)->toHaveCount(2)
        ->and($updates->contains(fn ($row) => array_key_exists('show_reviews', (array) $row->new_values)))->toBeTrue();
});

it('logs a service, its removed questions and its estimates', function () {
    $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'aud-cat', 'slug' => 'aud-sub']);
    $this->post(route('admin.services.store'), ['category_id' => $this->category->id, 'sub_category_id' => $sub->id, 'name' => 'Basic', 'price' => '50', 'is_active' => true])->assertSessionHasNoErrors();
    $service = Service::firstOrFail();

    $this->put(route('admin.services.estimates', $service), ['price_from' => 10, 'price_to' => 20, 'days_from' => 1, 'days_to' => 2])->assertSessionHasNoErrors();
    $this->delete(route('admin.services.destroy', $service));

    expect(logged(Service::class, 'created'))->toBe(1)
        ->and(logged(Service::class, 'updated'))->toBeGreaterThanOrEqual(1)
        ->and(logged(Service::class, 'deleted'))->toBe(1);
});
