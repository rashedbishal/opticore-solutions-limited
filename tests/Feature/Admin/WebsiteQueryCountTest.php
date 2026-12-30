<?php

use App\Models\Admin;
use App\Models\Blog;
use App\Models\Brand;
use App\Models\Category;
use App\Models\ClientReview;
use App\Models\Faq;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use App\Models\Testimonial;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * No list page of the Website section may ask the database more questions the more rows it shows (an N+1 problem):
 * the number of queries with a few rows must equal the number with many.
 */
beforeEach(function () {
    $this->actingAs(Admin::factory()->create(['is_super_admin' => true]), 'admin');
    $this->category = Category::factory()->create(['slug' => 'qc-cat', 'label' => 'QC Cat']);
});

function websiteQueriesFor(string $url): int
{
    // (a first request pays for one-time set-up, so it is made and thrown away)
    test()->get($url)->assertOk();

    foreach (['pgsql', 'admin'] as $connection) {
        DB::connection($connection)->flushQueryLog();
        DB::connection($connection)->enableQueryLog();
    }

    test()->get($url)->assertOk();

    return count(DB::connection('pgsql')->getQueryLog()) + count(DB::connection('admin')->getQueryLog());
}

$pages = [
    'blogs' => [fn (int $n) => Blog::factory()->count($n)->create(), 'admin.blogs.index'],
    'faqs' => [fn (int $n) => Faq::factory()->count($n)->create(), 'admin.faqs.index'],
    'brands' => [fn (int $n) => Brand::factory()->count($n)->create(), 'admin.brands.index'],
    'testimonials' => [fn (int $n) => collect(range(1, $n))->each(fn ($i) => Testimonial::create(['name' => "N$i", 'company' => 'C', 'role' => 'R', 'description' => 'd'])), 'admin.testimonials.index'],
    'sub categories' => [fn (int $n) => PortfolioSubCategory::factory()->count($n)->create(['category_slug' => 'qc-cat']), 'admin.sub-categories.index'],
    'services' => [function (int $n) {
        $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'qc-cat']);
        collect(range(1, $n))->each(fn ($i) => Service::create(['category_id' => Category::where('slug', 'qc-cat')->value('id'), 'sub_category_id' => $sub->id, 'name' => "S$i", 'slug' => 'qc-'.Str::random(8), 'price' => '10']));
    }, 'admin.services.index'],
    'categories' => [fn (int $n) => Category::factory()->count($n)->create(), 'admin.categories.index'],
];

foreach ($pages as $name => [$seed, $route]) {
    it("asks the database the same number of questions for few and many rows: {$name}", function () use ($seed, $route) {
        $seed(2);
        $few = websiteQueriesFor(route($route));

        $seed(9);
        $many = websiteQueriesFor(route($route));

        expect($many)->toBe($few);
    });
}

it('does not ask more questions the more reviews Review Control lists', function () {
    $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'qc-cat']);
    $make = fn (int $n) => ClientReview::factory()->count($n)->create(['sub_category_id' => $sub->id, 'category_slug' => 'qc-cat']);

    $make(2);
    $few = websiteQueriesFor(route('admin.client-reviews.index'));
    $make(7);
    $many = websiteQueriesFor(route('admin.client-reviews.index'));

    expect($many)->toBe($few);
});

it('lists services a page at a time', function () {
    $sub = PortfolioSubCategory::factory()->create(['category_slug' => 'qc-cat']);
    foreach (range(1, 30) as $i) {
        Service::create(['category_id' => Category::where('slug', 'qc-cat')->value('id'), 'sub_category_id' => $sub->id, 'name' => "S$i", 'slug' => 'qp-'.Str::random(8), 'price' => '10']);
    }

    $this->get(route('admin.services.index'))
        ->assertInertia(fn ($page) => $page->has('services.data', 25)->where('services.total', 30));
});
