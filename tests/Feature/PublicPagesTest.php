<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Blog;
use App\Models\Category;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Testing\AssertableInertia as Assert;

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

it('keeps the client project room out of server rendering, where its chat panel needs the browser', function () {
    $withoutSsr = (fn () => $this->withoutSsr)->call(app(HandleInertiaRequests::class));

    foreach (['projects', 'projects/12', 'projects/12/anything'] as $path) {
        expect(Request::create("/{$path}")->is(...$withoutSsr))->toBeTrue($path);
    }

    // the public marketing pages stay server-rendered
    expect(Request::create('/about-us')->is(...$withoutSsr))->toBeFalse()
        ->and(Request::create('/career')->is(...$withoutSsr))->toBeFalse();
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

    $this->get(route('contact'))->assertSuccessful();
});

it('renders each of the static informational pages', function (string $routeName, string $component) {
    $this->get(route($routeName))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page->component($component));
})->with([
    ['aboutUs', 'About'],
    ['career', 'Career'],
    ['contact', 'Contact'],
    ['faq', 'FAQ'],
    ['privacyPolicy', 'PrivacyPolicy'],
    ['termsConditions', 'TermsConditions'],
]);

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

it('leads the removed pages and the old /old-web addresses to where they went', function (string $from, string $to) {
    $this->get($from)->assertStatus(301)->assertRedirect($to);
})->with([
    ['/old-web', '/'],
    ['/old-web/about-us', '/about-us?moved=1'],
    ['/old-web/contact?source=mail', '/contact?source=mail&moved=1'],
    ['/old-web/blog/a-post', '/blog/a-post?moved=1'],
    ['/old-web/career', '/career?moved=1'],
    ['/old-web/message-from-md', '/about-us'],
    ['/message-from-md', '/about-us'],
    ['/old-web/hire-us', '/services'],
    ['/hire-us/video-editing/wedding-video-editing', '/services'],
    ['/old-web/portfolio', '/services'],
    ['/portfolio/video-editing', '/services'],
    ['/portfolio-search?q=logo', '/services'],
    ['/old-web/portfolio-item/1', '/services'],
    ['/old-web/video-editing', '/services/video-editing'],
    ['/video-editing', '/services/video-editing'],
]);
