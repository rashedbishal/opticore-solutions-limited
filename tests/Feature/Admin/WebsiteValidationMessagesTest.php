<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\PortfolioSubCategory;
use App\Models\Service;

/**
 * Every form of the Website section answers a bad entry with a readable message for the right field (the screens
 * show these messages; the browser pass checks that they do).
 */
beforeEach(function () {
    $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin');
    $this->category = Category::factory()->create(['slug' => 'vm-cat', 'label' => 'VM Cat']);
    $this->sub = PortfolioSubCategory::factory()->create(['category_slug' => 'vm-cat', 'slug' => 'vm-sub']);
});

dataset('bad entries', [
    'blog' => ['post', fn () => route('admin.blogs.store'), [], ['title', 'category', 'meta_description', 'content', 'author']],
    'FAQ' => ['post', fn () => route('admin.faqs.store'), [], ['question', 'answer']],
    'testimonial' => ['post', fn () => route('admin.testimonials.store'), [], ['name', 'company', 'role', 'description']],
    'brand' => ['post', fn () => route('admin.brands.store'), [], ['name']],
    'category' => ['post', fn () => route('admin.categories.store'), [], ['label']],
    'sub category' => ['post', fn () => route('admin.sub-categories.store'), [], ['category_slug', 'name']],
    'service' => ['post', fn () => route('admin.services.store'), [], ['category_id', 'name']],
    'service price' => ['post', fn () => route('admin.services.store'), ['category_id' => 1, 'name' => 'X', 'price' => '50-80'], ['price']],
    'website settings' => ['put', fn () => route('admin.website-settings.update'), ['contact_email' => 'not-an-email', 'social_facebook' => 'ftp://x.test', 'bin' => '12'], ['contact_email', 'social_facebook', 'bin']],
    'reviews switch' => ['put', fn () => route('admin.website-settings.reviews'), ['show_reviews' => 'maybe'], ['show_reviews']],
    'home video' => ['post', fn () => route('admin.home-videos.store'), [], ['list', 'file']],
    'gallery' => ['post', fn () => route('admin.sub-categories.gallery.store', 'vm-sub'), [], ['media']],
]);

it('answers a bad entry with a readable message for each wrong field', function (string $method, Closure $url, array $payload, array $fields) {
    $response = $this->{$method}($url(), $payload)->assertInvalid($fields);

    $errors = session('errors')->getBag('default')->getMessages();

    foreach ($fields as $field) {
        $message = $errors[$field][0] ?? '';
        expect($message)->not->toBe('')->and($message)->not->toContain('validation.');
    }
})->with('bad entries');

it('explains why estimates are refused, under the field names the screen shows next to its button', function () {
    $service = Service::create(['category_id' => $this->category->id, 'name' => 'X', 'slug' => 'vm-x']);

    $this->put(route('admin.services.estimates', $service), ['price_from' => 50, 'price_to' => 10])
        ->assertInvalid(['price_to']);
});

it('explains why a form cannot be published, under the name the screen shows next to the button', function () {
    $service = Service::create(['category_id' => $this->category->id, 'name' => 'X', 'slug' => 'vm-x']);
    // a choice question with no options is not a valid form
    $service->fields()->create(['key' => 'colour', 'label' => 'Colour', 'type' => 'choice', 'options' => [], 'position' => 0]);

    $this->post(route('admin.services.publish', $service))
        ->assertSessionHasErrors('publish');

    expect(session('errors')->first('publish'))->not->toBe('');
});

it('words the website settings errors in plain language', function () {
    $this->put(route('admin.website-settings.update'), ['social_facebook' => 'ftp://x.test', 'bin' => '12'])
        ->assertInvalid(['social_facebook', 'bin']);

    expect(session('errors')->first('social_facebook'))->toBe('The Facebook link must be a web address starting with http:// or https://.')
        ->and(session('errors')->first('bin'))->toBe('The BIN must be 9 to 13 digits.');
});
