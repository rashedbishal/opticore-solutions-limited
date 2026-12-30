<?php

use App\Models\Admin;
use App\Models\Blog;
use App\Models\Category;
use App\Models\Faq;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use App\Models\SiteSetting;
use App\Models\Testimonial;
use App\Support\ConcurrentEdit;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin');
    $this->category = Category::factory()->create(['slug' => 'conc-cat', 'label' => 'Conc Cat']);
});

/**
 * Each case: the record, the address that saves it, and a valid payload. A save made from a screen that was opened
 * before somebody else's save must be refused, with nothing written.
 */
dataset('editable', [
    'FAQ' => [fn () => [Faq::factory()->create(['question' => 'Old?']), fn ($m) => route('admin.faqs.update', $m), ['question' => 'New?', 'answer' => 'A.'], fn ($m) => $m->fresh()->question]],
    'testimonial' => [fn () => [Testimonial::create(['name' => 'Old', 'company' => 'C', 'role' => 'R', 'description' => 'd']), fn ($m) => route('admin.testimonials.update', $m), ['name' => 'New', 'company' => 'C', 'role' => 'R', 'description' => 'd'], fn ($m) => $m->fresh()->name]],
    'blog' => [fn () => [Blog::factory()->create(['title' => 'Old']), fn ($m) => route('admin.blogs.update', $m), ['title' => 'New', 'category' => 'Conc Cat', 'meta_description' => 'm', 'content' => '<p>x</p>', 'author' => 'A'], fn ($m) => $m->fresh()->title]],
    'category' => [fn () => [Category::factory()->create(['slug' => 'conc-two', 'label' => 'Old']), fn ($m) => route('admin.categories.update', $m), ['label' => 'New'], fn ($m) => $m->fresh()->label]],
    'sub category' => [fn () => [PortfolioSubCategory::factory()->create(['category_slug' => 'conc-cat', 'slug' => 'conc-sub', 'name' => 'Old']), fn ($m) => route('admin.sub-categories.update', $m), ['category_slug' => 'conc-cat', 'name' => 'New', 'slug' => 'conc-sub'], fn ($m) => $m->fresh()->name]],
    'service' => [fn () => [Service::create(['category_id' => Category::where('slug', 'conc-cat')->value('id'), 'name' => 'Old', 'slug' => 'conc-old']), fn ($m) => route('admin.services.update', $m), ['category_id' => Category::where('slug', 'conc-cat')->value('id'), 'name' => 'New', 'slug' => 'conc-old', 'is_active' => true, 'fields' => []], fn ($m) => $m->fresh()->name]],
    'website settings' => [fn () => [SiteSetting::current(), fn () => route('admin.website-settings.update'), ['contact_email' => 'new@example.com'], fn ($m) => $m->fresh()->contact_email]],
]);

it('refuses a save from a screen that is out of date, and writes nothing', function (Closure $make) {
    [$model, $url, $payload, $read] = $make();
    $before = $read($model);
    $stale = ConcurrentEdit::version($model) - 5;

    $this->put($url($model), $payload + ['_version' => $stale])->assertInvalid(['_version']);

    expect($read($model))->toBe($before);
})->with('editable');

it('saves when the screen is up to date, or sends no version', function (Closure $make) {
    [$model, $url, $payload, $read] = $make();

    $this->put($url($model), $payload + ['_version' => ConcurrentEdit::version($model)])->assertSessionHasNoErrors();
    expect($read($model))->not->toBeNull();

    $this->put($url($model->fresh()), $payload)->assertSessionHasNoErrors();
})->with('editable');

it('gives each edit screen its version', function () {
    $faq = Faq::factory()->create();

    $this->get(route('admin.faqs.edit', $faq))
        ->assertInertia(fn (Assert $page) => $page->where('faq.version', ConcurrentEdit::version($faq)));
    $this->get(route('admin.website-settings.index'))
        ->assertInertia(fn (Assert $page) => $page->where('version', ConcurrentEdit::version(SiteSetting::current())));
});

it('sees a change made by someone else in between', function () {
    $faq = Faq::factory()->create(['question' => 'Original?']);
    $opened = ConcurrentEdit::version($faq);

    // someone else saves a moment later (time moves on, so the record's saved time does too)
    $this->travel(10)->seconds();
    $this->put(route('admin.faqs.update', $faq), ['question' => 'Theirs?', 'answer' => 'A.', '_version' => $opened])->assertSessionHasNoErrors();

    // the first person, still on the old screen, is stopped
    $this->put(route('admin.faqs.update', $faq->fresh()), ['question' => 'Mine?', 'answer' => 'A.', '_version' => $opened])->assertInvalid(['_version']);

    expect($faq->fresh()->question)->toBe('Theirs?');
});

it('gives the rows of the list pages their version too, because their Edit pop-ups save with it', function () {
    $faq = Faq::factory()->create();
    $testimonial = Testimonial::create(['name' => 'N', 'company' => 'C', 'role' => 'R', 'description' => 'd']);
    $blog = Blog::factory()->create();

    $this->get(route('admin.faqs.index'))
        ->assertInertia(fn (Assert $page) => $page->where('faqs.data.0.version', ConcurrentEdit::version($faq)));
    $this->get(route('admin.testimonials.index'))
        ->assertInertia(fn (Assert $page) => $page->where('testimonials.data.0.version', ConcurrentEdit::version($testimonial)));
    $this->get(route('admin.blogs.index'))
        ->assertInertia(fn (Assert $page) => $page->where('blogs.data.0.version', ConcurrentEdit::version($blog)));
});
