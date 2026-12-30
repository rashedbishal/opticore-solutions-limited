<?php

use App\Jobs\ConvertPortfolioMedia;
use App\Models\Admin;
use App\Models\Blog;
use App\Support\Media\PortfolioMediaConverter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->admin = Admin::factory()->create();
});

// --- Index ---
it('renders the blog index page for admins', function () {
    Blog::factory()->count(3)->create();

    $this->actingAs($this->admin, 'admin')
        ->get(route('admin.blogs.index'))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Blog/Index')
            ->has('blogs')
        );
});

// --- Create ---
it('renders the blog create page', function () {
    $this->actingAs($this->admin, 'admin')
        ->get(route('admin.blogs.create'))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page->component('Admin/Blog/Create'));
});

// --- Store ---
it('stores a new blog post and redirects to index', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.blogs.store'), [
            'title' => 'How to Build a Brand',
            'category' => 'Graphic Design',
            'content' => 'This is the full blog content.',
            'excerpt' => 'A short excerpt.',
            'author' => 'Rashed',
            'read_time' => '5 min read',
            'meta_description' => 'A short description for search results.',
        ])
        ->assertRedirect(route('admin.blogs.index'));

    $this->assertDatabaseHas('blogs', ['title' => 'How to Build a Brand']);
});

it('auto-generates a unique slug on store', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.blogs.store'), [
            'title' => 'My Blog Post',
            'category' => 'Digital Marketing',
            'content' => 'Content here.',
            'author' => 'Test Author',
            'meta_description' => 'A short description for search results.',
        ]);

    $blog = Blog::where('title', 'My Blog Post')->first();
    expect($blog)->not->toBeNull();
    expect($blog->slug)->toStartWith('my-blog-post');
});

it('stores a blog post with an uploaded cover image and converts it in the background', function () {
    Storage::fake('public');
    Storage::fake('local');
    Queue::fake();

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.blogs.store'), [
            'title' => 'Blog With Image',
            'category' => 'Web Development',
            'content' => 'Content here.',
            'image' => UploadedFile::fake()->image('cover.heic', 800, 400),
            'author' => 'Test Author',
            'meta_description' => 'A short description for search results.',
        ]);

    $blog = Blog::where('title', 'Blog With Image')->first();
    expect($blog)->not->toBeNull()
        ->and($blog->image)->toBeNull()
        ->and($blog->image_status)->toBe('processing');

    Storage::disk('local')->assertExists($blog->image_source);
    Queue::assertPushed(ConvertPortfolioMedia::class, fn ($job) => $job->target === 'blog' && $job->id === $blog->id);
});

it('clears the blog index cache when storing a new post', function () {
    Cache::put('blog.index', 'cached', 60);

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.blogs.store'), [
            'title' => 'Cache Buster Post',
            'category' => 'Graphic Design',
            'content' => 'Some content.',
            'author' => 'Test Author',
            'meta_description' => 'A short description for search results.',
        ]);

    expect(Cache::has('blog.index'))->toBeFalse();
});

it('validates required fields when storing a blog', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.blogs.store'), [])
        ->assertInvalid(['title', 'content']);
});

it('validates category is required when storing a blog', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.blogs.store'), [
            'title' => 'Title Only',
            'content' => 'Content here.',
            'author' => 'Test Author',
            'meta_description' => 'A short description for search results.',
        ])
        ->assertInvalid(['category']);
});

it('rejects a category that is not in the Categories CMS', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.blogs.store'), [
            'title' => 'Title Only',
            'category' => 'Not A Real Category',
            'content' => 'Content here.',
            'author' => 'Test Author',
            'meta_description' => 'A short description for search results.',
        ])
        ->assertInvalid(['category']);
});

it('rejects a blog image exceeding 20 MB, and a file that is not a picture', function () {
    Storage::fake('public');
    Storage::fake('local');
    Queue::fake();
    $post = ['title' => 'Huge Image Blog', 'category' => 'Graphic Design', 'content' => 'Content.', 'author' => 'Test Author', 'meta_description' => 'A short description for search results.'];

    $this->actingAs($this->admin, 'admin')->post(route('admin.blogs.store'), $post + ['image' => UploadedFile::fake()->create('huge.png', 21_000, 'image/png')])->assertInvalid(['image']);
    $this->actingAs($this->admin, 'admin')->post(route('admin.blogs.store'), $post + ['image' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')])->assertInvalid(['image']);
});

// --- Edit ---
it('renders the blog edit page with the blog data', function () {
    $blog = Blog::factory()->create();

    $this->actingAs($this->admin, 'admin')
        ->get(route('admin.blogs.edit', $blog))
        ->assertSuccessful()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Blog/Edit')
            ->where('blog.id', $blog->id)
            ->where('blog.title', $blog->title)
        );
});

// --- Update ---
it('updates a blog post and redirects to index', function () {
    $blog = Blog::factory()->create(['title' => 'Old Title']);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.blogs.update', $blog), [
            'title' => 'New Title',
            'category' => 'Graphic Design',
            'content' => 'Updated content.',
            'author' => 'Test Author',
            'meta_description' => 'A short description for search results.',
        ])
        ->assertRedirect(route('admin.blogs.index'));

    $this->assertDatabaseHas('blogs', [
        'id' => $blog->id,
        'title' => 'New Title',
    ]);
});

it('replaces the blog image when a new one is uploaded: the old file goes once the new one is ready', function () {
    Storage::fake('public');
    Storage::fake('local');
    Queue::fake();

    $oldPath = UploadedFile::fake()->image('old.jpg')->store('blogs', 'public');
    $blog = Blog::factory()->create(['image' => Storage::url($oldPath)]);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.blogs.update', $blog), [
            'title' => $blog->title,
            'category' => $blog->category,
            'content' => 'Updated content.',
            'image' => UploadedFile::fake()->image('new.png', 900, 500),
            'author' => 'Test Author',
            'meta_description' => 'A short description for search results.',
        ])->assertRedirect(route('admin.blogs.edit', $blog));

    $blog->refresh();
    expect($blog->image_status)->toBe('processing');
    Storage::disk('public')->assertExists($oldPath);

    (new ConvertPortfolioMedia('blog', $blog->id, $blog->image_source))->handle(app(PortfolioMediaConverter::class));

    $blog->refresh();
    Storage::disk('public')->assertMissing($oldPath);
    expect($blog->image)->toStartWith('/storage/blogs/')->and($blog->image)->toEndWith('.webp')->and($blog->image_status)->toBeNull();
    Storage::disk('public')->assertExists(str_replace('/storage/', '', $blog->image));
    expect(Storage::disk('local')->allFiles('portfolio-media'))->toBe([]);
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('removes the blog cover image from the disk when asked', function () {
    Storage::fake('public');
    Storage::fake('local');

    $path = UploadedFile::fake()->image('cover.jpg')->store('blogs', 'public');
    $blog = Blog::factory()->create(['image' => Storage::url($path)]);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.blogs.update', $blog), [
            'title' => $blog->title, 'category' => $blog->category, 'content' => 'x', 'author' => 'A',
            'meta_description' => 'm', 'remove_image' => true,
        ])->assertRedirect(route('admin.blogs.edit', $blog));

    expect($blog->fresh()->image)->toBeNull();
    Storage::disk('public')->assertMissing($path);
});

it('clears slug and post caches when updating a blog', function () {
    $blog = Blog::factory()->create();
    Cache::put('blog.index', 'data', 60);
    Cache::put("blog.show.{$blog->slug}", 'data', 60);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.blogs.update', $blog), [
            'title' => 'Updated',
            'category' => 'Graphic Design',
            'content' => 'Content.',
            'author' => 'Test Author',
            'meta_description' => 'A short description for search results.',
        ]);

    expect(Cache::has('blog.index'))->toBeFalse()
        ->and(Cache::has("blog.show.{$blog->slug}"))->toBeFalse();
});

// --- Destroy ---
it('deletes a blog post and redirects back', function () {
    $blog = Blog::factory()->create();

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.blogs.destroy', $blog))
        ->assertRedirect();

    $this->assertDatabaseMissing('blogs', ['id' => $blog->id]);
});

it('deletes the associated image file when a blog is deleted', function () {
    Storage::fake('public');

    $file = UploadedFile::fake()->image('post.jpg');
    $path = $file->store('blogs', 'public');
    $blog = Blog::factory()->create(['image' => Storage::url($path)]);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.blogs.destroy', $blog));

    Storage::disk('public')->assertMissing($path);
    $this->assertDatabaseMissing('blogs', ['id' => $blog->id]);
});

it('keeps the cover picture when a post is edited without a new one', function () {
    Storage::fake('public');

    $path = UploadedFile::fake()->image('cover.webp')->store('blogs', 'public');
    $blog = Blog::factory()->create(['image' => Storage::url($path)]);

    // the screen sends the empty file field as a null value
    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.blogs.update', $blog), [
            'title' => 'A corrected title',
            'category' => $blog->category,
            'content' => 'Updated content.',
            'image' => null,
            'author' => 'Test Author',
            'meta_description' => 'A short description for search results.',
        ])
        ->assertSessionHasNoErrors();

    expect($blog->refresh()->image)->toBe(Storage::url($path));
    Storage::disk('public')->assertExists($path);
});
