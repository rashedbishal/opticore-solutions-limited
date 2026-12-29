<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Blog;
use App\Models\Category;
use App\Models\CategoryPortfolioItem;
use App\Models\Portfolio;
use App\Models\PortfolioSubCategory;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia as Assert;

it('renders the homepage', function () {
    $this->get(route('oldWeb.home'))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page->component('Home/Index'));
});

it('renders the blog index page', function () {
    Blog::factory()->create(['title' => 'A Published Post']);

    $this->get(route('blogs'))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Blogs/Index')
            ->has('dbBlogs')
        );
});

it('renders a single blog post page', function () {
    $blog = Blog::factory()->create(['slug' => 'a-great-read']);

    $this->get(route('blogShow', $blog->slug))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Blogs/Show')
            ->where('slug', 'a-great-read')
            ->where('dbBlog.title', $blog->title)
        );
});

it('returns 404 for an unknown blog slug', function () {
    $this->get(route('blogShow', 'does-not-exist'))->assertNotFound();
});

it('renders a cms-managed service page', function () {
    // CategorySeeder (run automatically in TestCase::setUp) seeds
    // 'video-editing' with real marketing content and is_active = true.
    $category = Category::query()->where('slug', 'video-editing')->first();

    $this->get('/old-web/'.$category->slug)
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Services/Show')
            ->where('service.name', $category->label)
        );
});

it('gives the service page its portfolio as a plain list and its current address, whoever filled the cache', function () {
    $category = Category::query()->where('slug', 'video-editing')->first();
    CategoryPortfolioItem::factory()->count(3)->create(['category_id' => $category->id]);
    $items = $category->portfolioItems()->count();
    $key = "categories.service-page.{$category->slug}";

    $service = function () use ($category) {
        return $this->get('/old-web/'.$category->slug)->assertSuccessful()->viewData('page')['props']['service'];
    };

    // The page itself fills the cache.
    Cache::forget($key);
    expect($service())->toMatchArray(['href' => '/old-web/video-editing'])
        ->and(array_is_list($service()['portfolio']))->toBeTrue()
        ->and($service()['portfolio'])->toHaveCount($items);

    // The scheduled warm-up used to cache its own copy: a Collection, and the address from before /old-web.
    Artisan::call('cache:warm');
    expect($service())->toMatchArray(['href' => '/old-web/video-editing'])
        ->and(array_is_list($service()['portfolio']))->toBeTrue()
        ->and($service()['portfolio'])->toHaveCount($items);

    // An entry some older code left behind: a Collection, or something that came back from the cache unreadable.
    $payload = $category->load('portfolioItems')->servicePagePayload();
    Cache::put($key, ['portfolio' => collect($payload['portfolio'])->keyBy('title')] + $payload, 60);
    expect(array_is_list($service()['portfolio']))->toBeTrue()->and($service()['portfolio'])->toHaveCount($items);

    Cache::put($key, ['portfolio' => (object) ['__PHP_Incomplete_Class_Name' => 'Illuminate\\Support\\Collection']] + $payload, 60);
    expect($service()['portfolio'])->toBe([]);
});

it('keeps the client project room out of server rendering, where its chat panel needs the browser', function () {
    $withoutSsr = (fn () => $this->withoutSsr)->call(app(HandleInertiaRequests::class));

    foreach (['projects', 'projects/12', 'projects/12/anything'] as $path) {
        expect(Request::create("/{$path}")->is(...$withoutSsr))->toBeTrue($path);
    }

    // the public marketing pages stay server-rendered
    expect(Request::create('/old-web/video-editing')->is(...$withoutSsr))->toBeFalse()
        ->and(Request::create('/old-web')->is(...$withoutSsr))->toBeFalse();
});

it('returns 404 for an inactive or unknown service slug', function () {
    Category::factory()->create(['slug' => 'hidden-category', 'is_active' => false]);

    $this->get('/hidden-category')->assertNotFound();
    $this->get('/totally-unknown-slug')->assertNotFound();
});

it('does not let the service catch-all route shadow other top-level pages', function () {
    $this->get(route('aboutUs'))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page->component('About'));

    $this->get(route('hireUs'))->assertSuccessful();
    $this->get(route('contact'))->assertSuccessful();
});

it('renders the portfolio landing page with category cards', function () {
    $this->get(route('portfolio'))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Portfolio/Show')
            ->has('categories')
        );
});

it('renders a portfolio category page with its sub-categories', function () {
    $subCategory = PortfolioSubCategory::factory()->create(['category_slug' => 'graphic-design']);

    $this->get(route('portfolioCategory', 'graphic-design'))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Portfolio/CategoryShow')
            ->where('category.slug', 'graphic-design')
            ->where('selectedSubCategory.slug', $subCategory->slug)
        );
});

it('returns 404 for an unknown portfolio category', function () {
    $this->get(route('portfolioCategory', 'not-a-real-category'))->assertNotFound();
});

it('renders a portfolio sub-category page with its portfolios', function () {
    $subCategory = PortfolioSubCategory::factory()->create(['category_slug' => 'web-development']);
    $portfolio = Portfolio::factory()->create([
        'category' => 'web-development',
        'sub_category_id' => $subCategory->id,
    ]);

    $this->get(route('portfolioSubCategory', ['web-development', $subCategory->slug]))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Portfolio/CategoryShow')
            ->where('selectedSubCategory.slug', $subCategory->slug)
            ->where("portfoliosBySubCategory.{$subCategory->slug}.0.id", $portfolio->id)
        );
});

it('returns 404 when the sub-category does not belong to the given category', function () {
    $subCategory = PortfolioSubCategory::factory()->create(['category_slug' => 'graphic-design']);

    $this->get(route('portfolioSubCategory', ['web-development', $subCategory->slug]))->assertNotFound();
});

it('renders a portfolio item preview page', function () {
    $portfolio = Portfolio::factory()->create();

    $this->get(route('portfolioPreview', $portfolio))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Portfolio/Preview')
            ->where('item.id', $portfolio->id)
        );
});

it('returns 404 for an unknown portfolio item', function () {
    $this->get(route('portfolioPreview', 999999))->assertNotFound();
});

it('renders each of the static informational pages', function (string $routeName, string $component) {
    $this->get(route($routeName))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page->component($component));
})->with([
    ['hireUs', 'HireUs'],
    ['aboutUs', 'About'],
    ['career', 'Career'],
    ['contact', 'Contact'],
    ['faq', 'FAQ'],
    ['messageFromMd', 'MessageFromMd'],
    ['privacyPolicy', 'PrivacyPolicy'],
    ['termsConditions', 'TermsConditions'],
]);

it('renders a hire-us sub-category page', function () {
    $subCategory = PortfolioSubCategory::factory()->create(['category_slug' => 'video-editing']);

    $this->get(route('hireUsSubCategory', ['video-editing', $subCategory->slug]))
        ->assertSuccessful();
});

it('renders the dashboard for an authenticated user with their tasks', function () {
    $user = User::factory()->create();
    $task = Task::factory()->create(['user_id' => $user->id, 'task_name' => 'My Task']);

    $this->actingAs($user)
        ->get(route('dashboard'))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard/Index')
            ->loadDeferredProps('default', fn (Assert $page) => $page
                ->where('tasks.0.id', $task->id)
                ->where('tasks.0.task_name', 'My Task')
            )
        );
});

it('redirects guests away from the dashboard', function () {
    $this->get(route('dashboard'))->assertRedirect(route('login'));
});

it('renders the profile page for an authenticated user', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('profile'))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page->component('Profile'));
});

it('redirects guests away from the profile page', function () {
    $this->get(route('profile'))->assertRedirect(route('login'));
});
