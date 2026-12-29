<?php

use App\Models\Admin;
use App\Models\Category;
use App\Models\CategoryPortfolioItem;
use App\Models\Portfolio;
use App\Models\PortfolioSubCategory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('public');
    $this->admin = Admin::factory()->create();
});

it('lists categories for the admin', function () {
    $this->actingAs($this->admin, 'admin')
        ->get(route('admin.categories.index'))
        ->assertOk();
});

it('creates a category', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.store'), [
            'slug' => 'photography',
            'label' => 'Photography',
            'description' => 'Professional photo shoots and editing.',
            'sort_order' => 5,
        ])
        ->assertRedirect(route('admin.categories.index'));

    $this->assertDatabaseHas('categories', [
        'slug' => 'photography',
        'label' => 'Photography',
        'sort_order' => 5,
    ]);
});

it('accepts a description up to the validated 500-character max without a db error', function () {
    // Regression test: `description` used to be varchar(255) while this
    // validation rule allowed up to 500 — Postgres rejected the insert
    // outright instead of truncating, producing an unhandled 500.
    $longDescription = str_repeat('a', 500);

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.store'), [
            'label' => 'Long Description Category',
            'description' => $longDescription,
        ])
        ->assertRedirect(route('admin.categories.index'));

    $this->assertDatabaseHas('categories', [
        'label' => 'Long Description Category',
        'description' => $longDescription,
    ]);
});

it('accepts an updated description up to the validated 500-character max without a db error', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();
    $longDescription = str_repeat('b', 500);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'description' => $longDescription,
        ])
        ->assertRedirect(route('admin.categories.index'));

    expect($category->refresh()->description)->toBe($longDescription);
});

it('rejects category creation with missing required fields', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.store'), [])
        ->assertInvalid(['label']);
});

it('auto-generates the slug from the label when none is provided', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.store'), [
            'label' => 'Motion Graphics & Animation',
        ])
        ->assertRedirect(route('admin.categories.index'));

    $this->assertDatabaseHas('categories', [
        'label' => 'Motion Graphics & Animation',
        'slug' => 'motion-graphics-animation',
    ]);
});

it('appends a numeric suffix instead of crashing when two labels auto-generate the same slug', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.store'), ['label' => 'Motion Graphics'])
        ->assertRedirect(route('admin.categories.index'));

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.store'), ['label' => 'Motion Graphics!!!'])
        ->assertRedirect(route('admin.categories.index'));

    $this->assertDatabaseHas('categories', ['label' => 'Motion Graphics', 'slug' => 'motion-graphics']);
    $this->assertDatabaseHas('categories', ['label' => 'Motion Graphics!!!', 'slug' => 'motion-graphics-2']);
});

it('rejects category creation with a duplicate slug', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.store'), [
            'slug' => 'graphic-design',
            'label' => 'Graphic Design Again',
        ])
        ->assertInvalid(['slug']);
});

it('rejects category creation with an invalid slug format', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.store'), [
            'slug' => 'Not A Slug!',
            'label' => 'Bad Slug',
        ])
        ->assertInvalid(['slug']);
});

it('updates a category label, description, and sort order', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => 'Graphic Design Updated',
            'description' => 'Updated description.',
            'sort_order' => 10,
        ])
        ->assertRedirect(route('admin.categories.index'));

    $category->refresh();

    expect($category->label)->toBe('Graphic Design Updated');
    expect($category->description)->toBe('Updated description.');
    expect($category->sort_order)->toBe(10);
});

it('keeps the slug unchanged when updating a category', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'slug' => 'attempted-change',
            'label' => 'Graphic Design',
            'description' => $category->description,
            'sort_order' => $category->sort_order,
        ])
        ->assertRedirect(route('admin.categories.index'));

    expect($category->refresh()->slug)->toBe('graphic-design');
});

it('blocks deleting a category that still has sub-categories', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();
    PortfolioSubCategory::factory()->create(['category_slug' => 'graphic-design']);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.destroy', $category))
        ->assertRedirect();

    $this->assertDatabaseHas('categories', ['id' => $category->id]);
});

it('blocks deleting a category that still has portfolio items', function () {
    $category = Category::query()->where('slug', 'web-development')->first();

    Portfolio::create([
        'title' => 'Sample Project',
        'category' => 'web-development',
        'alt' => 'Sample Project',
        'media_path' => 'portfolios/sample.jpg',
        'media_type' => 'image',
    ]);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.destroy', $category))
        ->assertRedirect();

    $this->assertDatabaseHas('categories', ['id' => $category->id]);
});

it('deletes a category that is not referenced anywhere', function () {
    $category = Category::query()->create([
        'slug' => 'unused-category',
        'label' => 'Unused Category',
        'sort_order' => 99,
    ]);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.destroy', $category))
        ->assertRedirect();

    $this->assertDatabaseMissing('categories', ['id' => $category->id]);
});

it('blocks unauthenticated GET to admin categories index', function () {
    $this->get(route('admin.categories.index'))->assertRedirect(route('admin.login'));
});

it('blocks unauthenticated POST to admin categories store', function () {
    $this->post(route('admin.categories.store'), [
        'slug' => 'injected',
        'label' => 'Injected',
    ])->assertRedirect(route('admin.login'));

    $this->assertDatabaseMissing('categories', ['slug' => 'injected']);
});

it('blocks unauthenticated DELETE to admin categories destroy', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->delete(route('admin.categories.destroy', $category))->assertRedirect(route('admin.login'));

    $this->assertDatabaseHas('categories', ['id' => $category->id]);
});

// --- Marketing page fields (merged in from the former Service model) ---

it('rejects an icon outside the allowed list when updating a category', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'icon' => 'NotAnAllowedIcon',
        ])
        ->assertInvalid(['icon']);
});

it('rejects a color outside the allowed palette when updating a category', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'color' => 'not-a-real-color',
        ])
        ->assertInvalid(['color']);
});

it('requires a long description when publishing a category', function () {
    $category = Category::query()->create(['slug' => 'unpublished-category', 'label' => 'Unpublished Category']);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'is_active' => true,
            'long_description' => '',
        ])
        ->assertInvalid(['long_description']);

    expect($category->refresh()->is_active)->toBeFalse();
});

it('allows publishing a category once a long description is provided', function () {
    $category = Category::query()->create(['slug' => 'publishable-category', 'label' => 'Publishable Category']);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'is_active' => true,
            'long_description' => 'A full hero paragraph for the marketing page.',
        ])
        ->assertRedirect(route('admin.categories.index'));

    $category->refresh();
    expect($category->is_active)->toBeTrue();
    expect($category->long_description)->toBe('A full hero paragraph for the marketing page.');
});

it('preserves the other headings sections when only one section is submitted', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();
    $originalProcessHeading = $category->headings['process'];

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'headings' => [
                'capabilities' => ['eyebrow' => 'New Eyebrow', 'title' => 'New Title'],
            ],
        ])
        ->assertRedirect(route('admin.categories.index'));

    $category->refresh();
    expect($category->headings['capabilities']['title'])->toBe('New Title');
    expect($category->headings['process'])->toBe($originalProcessHeading);
});

it('persists headings, sub_services, reasons, process, color, and the active flag when updating a category', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'is_active' => false,
            'color' => 'teal',
            'headings' => [
                'capabilities' => ['eyebrow' => 'Scope', 'title' => 'What We Do'],
            ],
            'sub_services' => [
                ['title' => 'Sub One', 'description' => 'Sub one description'],
            ],
            'reasons' => [
                ['title' => 'Reason One', 'description' => 'Reason one description'],
            ],
            'process' => [
                ['title' => 'Step One', 'description' => 'Step one description'],
            ],
        ])
        ->assertRedirect(route('admin.categories.index'));

    $category->refresh();

    expect($category->is_active)->toBeFalse();
    expect($category->color)->toBe('teal');
    expect($category->headings['capabilities']['title'])->toBe('What We Do');
    expect($category->sub_services[0]['title'])->toBe('Sub One');
    expect($category->reasons[0]['title'])->toBe('Reason One');
    expect($category->process[0]['title'])->toBe('Step One');
});

it('requires a title and description for each provided sub_service when updating a category', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'sub_services' => [
                ['title' => 'Only a title'],
            ],
        ])
        ->assertInvalid(['sub_services.0.description']);
});

it('clears the portfolio category cache when floating-card images are updated', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();
    Cache::put('portfolio.categories.index', 'stale', now()->addHour());

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.floating-card-images.store', $category), [
            'image' => UploadedFile::fake()->image('card.webp'),
        ])
        ->assertRedirect();

    expect(Cache::has('portfolio.categories.index'))->toBeFalse();
});

it('clears the portfolio category cache when floating-card images are removed', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();
    $category->update([
        'floating_card_image' => UploadedFile::fake()->image('card.webp')->store('categories/floating', 'public'),
    ]);
    Cache::put('portfolio.categories.index', 'stale', now()->addHour());

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.floating-card-images.destroy', $category))
        ->assertRedirect();

    expect(Cache::has('portfolio.categories.index'))->toBeFalse();
});

// --- Selected Work gallery (merged in from the former Service model) ---

it('adds an item to a category selected-work gallery', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.gallery.store', $category), [
            'image' => UploadedFile::fake()->image('work.webp'),
            'title' => 'Launch Film',
            'category' => 'Brand Video',
            'description' => 'A cinematic launch film.',
        ])
        ->assertRedirect();

    $item = CategoryPortfolioItem::where('category_id', $category->id)
        ->where('title', 'Launch Film')
        ->first();

    expect($item)->not->toBeNull();
    expect($item->alt)->toBe('Launch Film');

    Storage::disk('public')->assertExists($item->image);
});

it('rejects gallery uploads without an image', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.categories.gallery.store', $category), [
            'title' => 'Launch Film',
            'category' => 'Brand Video',
        ])
        ->assertInvalid(['image']);
});

it('removes a gallery item from a category and deletes the file', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();
    $path = UploadedFile::fake()->image('to-delete.jpg')->store('categories', 'public');

    $item = $category->portfolioItems()->create([
        'title' => 'To Delete',
        'category' => 'Test',
        'alt' => 'To Delete',
        'image' => $path,
        'sort_order' => 0,
    ]);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.gallery.destroy', [$category, $item]))
        ->assertRedirect();

    $this->assertDatabaseMissing('category_portfolio_items', ['id' => $item->id]);
    Storage::disk('public')->assertMissing($path);
});

it('returns 404 when deleting a gallery item that does not belong to the category', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();
    $otherCategory = Category::query()->where('slug', 'web-development')->first();

    $item = $otherCategory->portfolioItems()->create([
        'title' => 'Belongs Elsewhere',
        'category' => 'Test',
        'alt' => 'Belongs Elsewhere',
        'image' => 'categories/elsewhere.jpg',
        'sort_order' => 0,
    ]);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.gallery.destroy', [$category, $item]))
        ->assertNotFound();

    $this->assertDatabaseHas('category_portfolio_items', ['id' => $item->id]);
});

it('deletes a category and its gallery image files', function () {
    $category = Category::query()->create([
        'slug' => 'unused-with-gallery',
        'label' => 'Unused With Gallery',
        'sort_order' => 99,
    ]);
    $path = UploadedFile::fake()->image('gone.jpg')->store('categories', 'public');

    $category->portfolioItems()->create([
        'title' => 'Gone',
        'category' => 'Test',
        'alt' => 'Gone',
        'image' => $path,
        'sort_order' => 0,
    ]);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.categories.destroy', $category))
        ->assertRedirect();

    $this->assertDatabaseMissing('categories', ['id' => $category->id]);
    Storage::disk('public')->assertMissing($path);
});

it('blocks unauthenticated POST to admin categories gallery store', function () {
    $category = Category::query()->where('slug', 'graphic-design')->first();

    $this->post(route('admin.categories.gallery.store', $category), [
        'title' => 'Injected',
        'category' => 'Test',
        'image' => UploadedFile::fake()->image('work.webp'),
    ])->assertRedirect(route('admin.login'));

    $this->assertDatabaseMissing('category_portfolio_items', ['title' => 'Injected']);
});

// --- Permission gating ---

it('blocks a regular admin without the categories permission', function () {
    $admin = Admin::factory()->regular()->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.categories.index'))
        ->assertForbidden();
});

it('allows a regular admin granted the categories permission', function () {
    $admin = Admin::factory()->withPermissions(['categories'])->create();

    $this->actingAs($admin, 'admin')
        ->get(route('admin.categories.index'))
        ->assertSuccessful();
});

it('blocks a regular admin without the categories permission from the gallery routes', function () {
    $admin = Admin::factory()->regular()->create();
    $category = Category::query()->where('slug', 'graphic-design')->first();
    $item = $category->portfolioItems()->create([
        'title' => 'Guarded Item',
        'category' => 'Test',
        'alt' => 'Guarded Item',
        'image' => 'categories/guarded.jpg',
        'sort_order' => 0,
    ]);

    $this->actingAs($admin, 'admin')
        ->post(route('admin.categories.gallery.store', $category), [
            'title' => 'Injected',
            'category' => 'Test',
            'image' => UploadedFile::fake()->image('work.webp'),
        ])
        ->assertForbidden();

    $this->actingAs($admin, 'admin')
        ->delete(route('admin.categories.gallery.destroy', [$category, $item]))
        ->assertForbidden();

    $this->assertDatabaseMissing('category_portfolio_items', ['title' => 'Injected']);
    $this->assertDatabaseHas('category_portfolio_items', ['id' => $item->id]);
});

it('saves a service\'s tile scene and colour and sends them to the Start now page', function () {
    $category = Category::query()->where('slug', 'graphic-design')->firstOrFail();
    expect($category->scene)->toBe('design');

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'scene' => 'photography',
            'tile_color' => 'navy',
        ])
        ->assertRedirect(route('admin.categories.index'));

    // as a visitor: signed-in staff are sent to the CMS, as from the home page
    auth('admin')->logout();
    $this->get('/services')
        ->assertInertia(fn ($page) => $page
            ->where('services.0.scene', 'photography')
            ->where('services.0.color', 'navy'));
});

it('rejects a scene or tile colour that does not exist', function () {
    $category = Category::query()->where('slug', 'graphic-design')->firstOrFail();

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'scene' => 'nope',
            'tile_color' => 'pink',
        ])
        ->assertSessionHasErrors(['scene', 'tile_color']);
});

it('sends the old Design Lab address to the services page', function () {
    $this->get('/design-lab/start-services')->assertRedirect('/services')->assertStatus(301);
});

it('shows each sub service on its own page with the packages the CMS holds', function () {
    $admin = Admin::motherAdmin() ?? Admin::factory()->create(['is_super_admin' => true]);
    $category = Category::query()->where('slug', 'graphic-design')->firstOrFail();

    $this->actingAs($admin, 'admin')
        ->put(route('admin.categories.update', $category), [
            'label' => $category->label,
            'sub_services' => [[
                'title' => 'Logo Design',
                'description' => 'A mark of your own.',
                'includes' => "Vector files\n\n Colour guide ",
                'packages' => ['basic' => ['price' => '900', 'features' => 'One concept']],
            ]],
        ])
        ->assertRedirect(route('admin.categories.index'));

    auth('admin')->logout();

    $this->get('/services/graphic-design/logo-design')
        ->assertInertia(fn ($page) => $page
            ->component('StartServiceDetail')
            ->where('service.includes', ['Vector files', 'Colour guide'])
            ->where('service.packages.0.price', '900')
            ->where('service.packages.1.price', '')
            ->where('service.packages.0.features', ['One concept'])
            ->where('service.packages.2.price', ''));

    $this->get('/services/graphic-design/nothing-here')->assertNotFound();
    $this->get('/services/nothing/logo-design')->assertNotFound();
});

it('opens the services list and one category from clean addresses, and sends the older ones there', function () {
    $this->get('/services')
        ->assertInertia(fn ($page) => $page->component('StartServices')->where('active', null));
    $this->get('/services/graphic-design')
        ->assertInertia(fn ($page) => $page->component('StartServices')->where('active', 'graphic-design'));
    $this->get('/services/nothing')->assertNotFound();

    $this->get('/services/company')->assertRedirect('/services')->assertStatus(301);
    $this->get('/services/individual/graphic-design')->assertRedirect('/services/graphic-design')->assertStatus(301);
    $this->get('/services/company/graphic-design/logo-design')->assertRedirect('/services/graphic-design/logo-design');
    $this->get('/services/all/graphic-design/logo-design')->assertRedirect('/services/graphic-design/logo-design');
    $this->get('/start-services?for=individual')->assertRedirect('/services')->assertStatus(301);
    $this->get('/start-services/all')->assertRedirect('/services')->assertStatus(301);
    $this->get('/start-services/graphic-design/logo-design?for=company')->assertRedirect('/services/graphic-design/logo-design');
});

it('keeps one price for each package, and shows an older entry with its company price', function () {
    $category = Category::query()->where('slug', 'graphic-design')->firstOrFail();
    $category->update(['sub_services' => [[
        'title' => 'Logo Design',
        'description' => 'A mark of your own.',
        'packages' => [
            'basic' => ['price' => '700', 'price_company' => '900'],
            'advanced' => ['price_individual' => '300'],
        ],
    ]]]);

    expect(Category::packagePrice($category->fresh()->sub_services[0], 'basic'))->toBe('700')
        ->and(Category::packagePrice($category->fresh()->sub_services[0], 'advanced'))->toBe('300')
        ->and(Category::packagePrice($category->fresh()->sub_services[0], 'premium'))->toBe('');
});

it('keeps the stashed price list in the Design Lab', function () {
    $category = Category::query()->where('slug', 'graphic-design')->firstOrFail();
    $category->update(['sub_services' => [[
        'title' => 'Logo Design',
        'description' => 'A mark of your own.',
        'packages' => ['basic' => ['price_company' => '900'], 'premium' => ['price_company' => '5000']],
    ]]]);

    $this->get('/services/all')->assertRedirect('/services');
    $this->get('/design-lab/all-services')
        ->assertInertia(fn ($page) => $page
            ->component('DesignLab/Index')
            ->where('categories', fn ($categories) => collect($categories)
                ->firstWhere('slug', 'graphic-design')['items'][0]['packages'][2]['price'] === '5000'));
});

it('shows a sub service the gallery of the same name, or the one picked in the CMS', function () {
    $category = Category::query()->where('slug', 'graphic-design')->firstOrFail();
    $album = fn (string $slug, string $name) => PortfolioSubCategory::query()->create(['category_slug' => 'graphic-design', 'slug' => $slug, 'name' => $name]);
    $same = $album('test-logo', 'Test Logo');
    $other = $album('test-other', 'Other work');
    Portfolio::query()->create(['title' => 'A mark', 'category' => 'graphic-design', 'sub_category_id' => $same->id, 'media_path' => 'portfolio/a.webp', 'media_type' => 'image']);
    Portfolio::query()->create(['title' => 'A film', 'category' => 'graphic-design', 'sub_category_id' => $other->id, 'media_type' => 'youtube', 'youtube_video_id' => 'abc12345678']);
    $item = ['title' => 'Test Logo', 'description' => 'x'];

    $category->update(['sub_services' => [$item]]);
    $this->get('/services/graphic-design/test-logo')
        ->assertInertia(fn ($page) => $page->has('gallery', 1)->where('gallery.0.title', 'A mark')->has('search'));

    $category->update(['sub_services' => [[...$item, 'gallery' => 'test-other']]]);
    $this->get('/services/graphic-design/test-logo')
        ->assertInertia(fn ($page) => $page->has('gallery', 1)->where('gallery.0.youtube', 'abc12345678'));
});

it('gives each sub service on the services page the thumbnail of its portfolio sub category', function () {
    $category = Category::query()->where('slug', 'graphic-design')->firstOrFail();
    $album = fn (string $slug, ?string $image) => PortfolioSubCategory::query()->create(['category_slug' => 'graphic-design', 'slug' => $slug, 'name' => $slug, 'image' => $image]);
    $album('test-logo', 'sub-categories/logo.webp');
    $album('test-other', 'sub-categories/other.webp');
    $album('test-bare', null);
    $category->update(['sub_services' => [
        ['title' => 'Test Logo', 'description' => 'x'],
        ['title' => 'Test Picked', 'description' => 'x', 'gallery' => 'test-other'],
        ['title' => 'Test Bare', 'description' => 'x'],
        ['title' => 'Test Alone', 'description' => 'x'],
    ]]);

    $items = collect(Category::startServices())->firstWhere('slug', 'graphic-design')['items'];

    expect(array_column($items, 'image'))->toBe([
        asset('storage/sub-categories/logo.webp'),
        asset('storage/sub-categories/other.webp'),
        null,
        null,
    ]);
});
