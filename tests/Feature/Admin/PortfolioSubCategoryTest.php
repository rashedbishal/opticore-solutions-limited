<?php

use App\Jobs\ConvertPortfolioMedia;
use App\Models\Admin;
use App\Models\Category;
use App\Models\Portfolio;
use App\Models\PortfolioSubCategory;
use App\Support\Media\PortfolioMediaConverter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('public');
    Storage::fake('local');
    $this->admin = Admin::factory()->create();
});

it('rejects sub-category creation with missing required fields', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.store'), [])
        ->assertInvalid(['category_slug', 'name']);
});

it('rejects sub-category creation with an invalid category slug', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.store'), [
            'category_slug' => 'not-a-real-category',
            'name' => 'Some Service',
        ])
        ->assertInvalid(['category_slug']);
});

it('rejects sub-category creation with a duplicate slug', function () {
    PortfolioSubCategory::factory()->create(['slug' => 'logo-design']);

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.store'), [
            'category_slug' => 'graphic-design',
            'name' => 'Logo Design Two',
            'slug' => 'logo-design',
        ])
        ->assertInvalid(['slug']);
});

it('adds media to a sub-category gallery', function () {
    Queue::fake();
    $subCategory = PortfolioSubCategory::factory()->create();

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.gallery.store', $subCategory), [
            'media' => UploadedFile::fake()->image('gallery-item.jpg'),
            'caption' => 'A sample caption',
        ])
        ->assertRedirect();

    $portfolio = Portfolio::query()->where('sub_category_id', $subCategory->id)->first();

    expect($portfolio)->not->toBeNull();
    expect($portfolio->title)->toBe('A sample caption');
    expect($portfolio->category)->toBe($subCategory->category_slug);
    // (any picture format is taken; it is converted in the background and is not shown until it is Ready)
    expect($portfolio->media_type)->toBe('image')
        ->and($portfolio->status)->toBe('processing')
        ->and($portfolio->media_path)->toBeNull();

    Storage::disk('local')->assertExists($portfolio->source_path);
    Queue::assertPushed(ConvertPortfolioMedia::class, fn ($job) => $job->target === 'gallery' && $job->id === $portfolio->id);
    expect(Portfolio::query()->ready()->where('sub_category_id', $subCategory->id)->count())->toBe(0);
});

it('detects video media type when adding gallery items', function () {
    Queue::fake();
    $subCategory = PortfolioSubCategory::factory()->create();

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.gallery.store', $subCategory), [
            'media' => UploadedFile::fake()->create('clip.mp4', 1000, 'video/mp4'),
        ])
        ->assertRedirect();

    $portfolio = Portfolio::query()->where('sub_category_id', $subCategory->id)->first();

    expect($portfolio->media_type)->toBe('video');
    expect($portfolio->title)->toBe($subCategory->name);
    expect($portfolio->status)->toBe('processing');
});

it('takes any picture or video format for the gallery, and refuses what is neither', function () {
    Queue::fake();
    $subCategory = PortfolioSubCategory::factory()->create();
    $url = route('admin.sub-categories.gallery.store', $subCategory);

    foreach (['photo.heic' => 'image/heic', 'photo.avif' => 'image/avif', 'photo.tiff' => 'image/tiff', 'clip.mkv' => 'video/x-matroska'] as $name => $mime) {
        $this->actingAs($this->admin, 'admin')->post($url, ['media' => UploadedFile::fake()->create($name, 100, $mime)])->assertValid();
    }

    $this->actingAs($this->admin, 'admin')->post($url, ['media' => UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')])->assertInvalid(['media']);
    $this->actingAs($this->admin, 'admin')->post($url, ['media' => UploadedFile::fake()->create('logo.svg', 10, 'image/svg+xml')])->assertInvalid(['media']);

    expect(Portfolio::query()->where('sub_category_id', $subCategory->id)->count())->toBe(4);
});

it('takes a thumbnail of any picture format and converts it in the background', function () {
    Queue::fake();

    $this->actingAs($this->admin, 'admin')->post(route('admin.sub-categories.store'), [
        'category_slug' => array_key_first(Category::configShape()),
        'name' => 'Thumbnail Test',
        'image' => UploadedFile::fake()->create('cover.heic', 100, 'image/heic'),
    ])->assertRedirect();

    $sub = PortfolioSubCategory::query()->where('name', 'Thumbnail Test')->firstOrFail();

    expect($sub->image_status)->toBe('processing')->and($sub->image)->toBeNull();
    Storage::disk('local')->assertExists($sub->image_source);
    Queue::assertPushed(ConvertPortfolioMedia::class, fn ($job) => $job->target === 'thumbnail' && $job->id === $sub->id);
});

it('refuses a thumbnail that is not a picture', function () {
    Queue::fake();
    $sub = PortfolioSubCategory::factory()->create();

    foreach ([UploadedFile::fake()->create('clip.mp4', 100, 'video/mp4'), UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')] as $file) {
        $this->actingAs($this->admin, 'admin')->post(route('admin.sub-categories.update', $sub), [
            '_method' => 'PUT', 'category_slug' => $sub->category_slug, 'name' => $sub->name, 'slug' => $sub->slug, 'image' => $file,
        ])->assertInvalid(['image']);
    }

    Queue::assertNothingPushed();
});

it('removes a sub-category thumbnail', function () {
    Queue::fake();
    $path = UploadedFile::fake()->image('old.jpg')->store('sub-categories', 'public');
    $sub = PortfolioSubCategory::factory()->create(['image' => $path]);

    $this->actingAs($this->admin, 'admin')->post(route('admin.sub-categories.update', $sub), [
        '_method' => 'PUT', 'category_slug' => $sub->category_slug, 'name' => $sub->name, 'slug' => $sub->slug, 'remove_image' => true,
    ])->assertRedirect();

    expect($sub->fresh()->image)->toBeNull();
    Storage::disk('public')->assertMissing($path);
});

it('converts a thumbnail upload to a small WebP and drops the old one', function () {
    $old = UploadedFile::fake()->image('old.jpg')->store('sub-categories', 'public');
    $source = UploadedFile::fake()->image('new.png', 2400, 1200)->store('portfolio-media/uploads', 'local');
    $sub = PortfolioSubCategory::factory()->create(['image' => $old, 'image_status' => 'processing', 'image_source' => $source]);

    (new ConvertPortfolioMedia('thumbnail', $sub->id, $source))->handle(app(PortfolioMediaConverter::class));

    $sub->refresh();
    expect($sub->image)->toEndWith('.webp')->and($sub->image_status)->toBeNull()->and($sub->image_source)->toBeNull();
    Storage::disk('public')->assertExists($sub->image);
    Storage::disk('public')->assertMissing($old);
    Storage::disk('local')->assertMissing($source);
    expect(getimagesize(Storage::disk('public')->path($sub->image))[0])->toBeLessThanOrEqual(1000);
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('converts an animated WebP thumbnail, which ffmpeg alone cannot read', function () {
    $dir = Storage::disk('local')->path('portfolio-media/uploads');
    @mkdir($dir, 0775, true);
    exec('ffmpeg -hide_banner -loglevel error -y -f lavfi -i testsrc2=size=600x400:rate=5 -t 2 -c:v libwebp_anim -loop 0 '.escapeshellarg($dir.'/anim.webp'));
    $sub = PortfolioSubCategory::factory()->create(['image_status' => 'processing', 'image_source' => 'portfolio-media/uploads/anim.webp']);

    (new ConvertPortfolioMedia('thumbnail', $sub->id, 'portfolio-media/uploads/anim.webp'))->handle(app(PortfolioMediaConverter::class));

    $sub->refresh();
    expect($sub->image_status)->toBeNull()->and($sub->image)->toEndWith('.webp');
    Storage::disk('public')->assertExists($sub->image);
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')) || ! extension_loaded('imagick'), 'ffmpeg or Imagick is not installed.');

it('keeps the old thumbnail and says why when a new one cannot be converted', function () {
    $old = UploadedFile::fake()->image('old.jpg')->store('sub-categories', 'public');
    Storage::disk('local')->put('portfolio-media/uploads/bad.png', 'this is not a picture');
    $sub = PortfolioSubCategory::factory()->create(['image' => $old, 'image_status' => 'processing', 'image_source' => 'portfolio-media/uploads/bad.png']);

    (new ConvertPortfolioMedia('thumbnail', $sub->id, 'portfolio-media/uploads/bad.png'))->handle(app(PortfolioMediaConverter::class));

    $sub->refresh();
    expect($sub->image)->toBe($old)->and($sub->image_status)->toBe('failed')->and($sub->image_error)->not->toBeEmpty();
    Storage::disk('public')->assertExists($old);
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('converts a gallery video to WebM with sound and shows it only once it is Ready', function () {
    $dir = Storage::disk('local')->path('portfolio-media/uploads');
    @mkdir($dir, 0775, true);
    exec('ffmpeg -hide_banner -loglevel error -y -f lavfi -i testsrc=size=640x360:rate=24 -f lavfi -i sine=frequency=440 -t 2 -c:v libx264 -c:a aac '.escapeshellarg($dir.'/clip.mov'));
    $sub = PortfolioSubCategory::factory()->create();
    $work = Portfolio::create(['title' => 'Clip', 'category' => $sub->category_slug, 'sub_category_id' => $sub->id, 'alt' => 'Clip', 'media_type' => 'video', 'status' => 'processing', 'source_path' => 'portfolio-media/uploads/clip.mov']);

    expect(Portfolio::query()->ready()->count())->toBe(0);

    (new ConvertPortfolioMedia('gallery', $work->id, 'portfolio-media/uploads/clip.mov'))->handle(app(PortfolioMediaConverter::class));

    $work->refresh();
    expect($work->status)->toBe('ready')->and($work->media_path)->toEndWith('.webm')->and(Portfolio::query()->ready()->count())->toBe(1);
    Storage::disk('local')->assertMissing('portfolio-media/uploads/clip.mov');
    $streams = (string) shell_exec('ffprobe -v error -show_entries stream=codec_type -of csv=p=0 '.escapeshellarg(Storage::disk('public')->path($work->media_path)));
    expect($streams)->toContain('audio')->and($streams)->toContain('video');
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('leaves exactly one file behind after a thumbnail is replaced: the new one', function () {
    $old = UploadedFile::fake()->image('old.jpg')->store('sub-categories', 'public');
    $source = UploadedFile::fake()->image('new.png', 900, 600)->store('portfolio-media/uploads', 'local');
    $sub = PortfolioSubCategory::factory()->create(['image' => $old, 'image_status' => 'processing', 'image_source' => $source]);

    (new ConvertPortfolioMedia('thumbnail', $sub->id, $source))->handle(app(PortfolioMediaConverter::class));

    expect(Storage::disk('public')->allFiles('sub-categories'))->toHaveCount(1)
        ->and(Storage::disk('local')->allFiles('portfolio-media'))->toBe([]);
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('leaves no file behind when a conversion fails, and keeps the old thumbnail', function () {
    $old = UploadedFile::fake()->image('old.jpg')->store('sub-categories', 'public');
    Storage::disk('local')->put('portfolio-media/uploads/bad.png', 'this is not a picture');
    $sub = PortfolioSubCategory::factory()->create(['image' => $old, 'image_status' => 'processing', 'image_source' => 'portfolio-media/uploads/bad.png']);
    Storage::disk('local')->put('portfolio-media/uploads/bad2.mp4', 'this is not a video');
    $work = Portfolio::create(['title' => 'Bad', 'category' => $sub->category_slug, 'sub_category_id' => $sub->id, 'alt' => 'Bad', 'media_type' => 'video', 'status' => 'processing', 'source_path' => 'portfolio-media/uploads/bad2.mp4']);

    (new ConvertPortfolioMedia('thumbnail', $sub->id, 'portfolio-media/uploads/bad.png'))->handle(app(PortfolioMediaConverter::class));
    (new ConvertPortfolioMedia('gallery', $work->id, 'portfolio-media/uploads/bad2.mp4'))->handle(app(PortfolioMediaConverter::class));

    expect(Storage::disk('public')->allFiles('sub-categories'))->toBe([$old])
        ->and(Storage::disk('public')->allFiles('portfolios'))->toBe([])
        ->and(Storage::disk('local')->allFiles('portfolio-media'))->toBe([])
        ->and($work->fresh()->status)->toBe('failed');
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('throws away a finished file when its thumbnail was removed while it was being converted', function () {
    $source = UploadedFile::fake()->image('new.png')->store('portfolio-media/uploads', 'local');
    $sub = PortfolioSubCategory::factory()->create(['image_status' => 'processing', 'image_source' => $source]);

    // a converter that is slow: the thumbnail is removed while it works
    $converter = new class extends PortfolioMediaConverter
    {
        public ?int $subId = null;

        public function image(string $sourcePath, string $directory, int $edge): array
        {
            Storage::disk('public')->put('sub-categories/made.webp', 'webp');
            PortfolioSubCategory::query()->whereKey($this->subId)->update(['image' => null, 'image_status' => null, 'image_source' => null]);

            return ['path' => 'sub-categories/made.webp', 'bytes' => 4];
        }
    };
    $converter->subId = $sub->id;

    (new ConvertPortfolioMedia('thumbnail', $sub->id, $source))->handle($converter);

    Storage::disk('public')->assertMissing('sub-categories/made.webp');
    expect($sub->fresh()->image)->toBeNull();
});

it('deletes the waiting upload when a thumbnail is removed or replaced before it was converted', function () {
    Queue::fake();
    $waiting = UploadedFile::fake()->image('waiting.png')->store('portfolio-media/uploads', 'local');
    $sub = PortfolioSubCategory::factory()->create(['image_status' => 'processing', 'image_source' => $waiting]);
    $base = ['_method' => 'PUT', 'category_slug' => $sub->category_slug, 'name' => $sub->name, 'slug' => $sub->slug];

    $this->actingAs($this->admin, 'admin')->post(route('admin.sub-categories.update', $sub), $base + ['image' => UploadedFile::fake()->image('again.png')])->assertRedirect();
    Storage::disk('local')->assertMissing($waiting);
    $newer = $sub->fresh()->image_source;
    Storage::disk('local')->assertExists($newer);

    $this->actingAs($this->admin, 'admin')->post(route('admin.sub-categories.update', $sub), $base + ['remove_image' => true])->assertRedirect();
    Storage::disk('local')->assertMissing($newer);
    expect($sub->fresh()->image_status)->toBeNull();
});

it('stays on the edit page when a thumbnail was uploaded or removed, and goes to the list otherwise', function () {
    Queue::fake();
    $sub = PortfolioSubCategory::factory()->create();
    $base = ['_method' => 'PUT', 'category_slug' => $sub->category_slug, 'name' => $sub->name, 'slug' => $sub->slug];

    $this->actingAs($this->admin, 'admin')->post(route('admin.sub-categories.update', $sub), $base + ['image' => UploadedFile::fake()->image('a.png')])
        ->assertRedirect(route('admin.sub-categories.edit', $sub->slug));
    $this->actingAs($this->admin, 'admin')->post(route('admin.sub-categories.update', $sub), $base + ['remove_image' => true])
        ->assertRedirect(route('admin.sub-categories.edit', $sub->slug));
    $this->actingAs($this->admin, 'admin')->post(route('admin.sub-categories.update', $sub), $base)
        ->assertRedirect(route('admin.sub-categories.index'));
});

it('does nothing for an upload that was replaced or removed while it waited', function () {
    $sub = PortfolioSubCategory::factory()->create(['image_status' => 'processing', 'image_source' => 'portfolio-media/uploads/newer.png']);

    (new ConvertPortfolioMedia('thumbnail', $sub->id, 'portfolio-media/uploads/older.png'))->handle(app(PortfolioMediaConverter::class));

    expect($sub->fresh()->image_status)->toBe('processing');
});

it('rejects a gallery entry with neither a file nor a YouTube link', function () {
    $subCategory = PortfolioSubCategory::factory()->create();

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.gallery.store', $subCategory), [])
        ->assertInvalid(['media', 'youtube_url']);
});

it('adds a YouTube link to a sub-category gallery', function () {
    $subCategory = PortfolioSubCategory::factory()->create();

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.gallery.store', $subCategory), [
            'youtube_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'caption' => 'A film',
        ])
        ->assertRedirect();

    $portfolio = Portfolio::query()->where('sub_category_id', $subCategory->id)->firstOrFail();

    expect($portfolio->media_type)->toBe('youtube')
        ->and($portfolio->youtube_video_id)->toBe('dQw4w9WgXcQ')
        ->and($portfolio->media_path)->toBeNull()
        ->and($portfolio->title)->toBe('A film');

    // a link that is not YouTube's is refused
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.sub-categories.gallery.store', $subCategory), ['youtube_url' => 'https://example.com/watch?v=dQw4w9WgXcQ'])
        ->assertInvalid(['youtube_url']);
});

it('removes the standalone Portfolios section from the CMS', function () {
    expect(Route::has('admin.portfolios.index'))->toBeFalse()
        ->and(Route::has('admin.portfolios.credentials.index'))->toBeFalse();
});

it('removes media from a sub-category gallery and deletes the file', function () {
    $subCategory = PortfolioSubCategory::factory()->create();
    $path = UploadedFile::fake()->image('to-delete.jpg')->store('portfolios', 'public');

    $portfolio = Portfolio::create([
        'title' => 'To Delete',
        'category' => $subCategory->category_slug,
        'sub_category_id' => $subCategory->id,
        'alt' => 'To Delete',
        'media_path' => $path,
        'media_type' => 'image',
    ]);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.sub-categories.gallery.destroy', [$subCategory, $portfolio]))
        ->assertRedirect();

    $this->assertDatabaseMissing('portfolios', ['id' => $portfolio->id]);
    Storage::disk('public')->assertMissing($path);
});

it('returns 404 when deleting gallery media that does not belong to the sub-category', function () {
    $subCategory = PortfolioSubCategory::factory()->create();
    $otherSubCategory = PortfolioSubCategory::factory()->create();

    $portfolio = Portfolio::create([
        'title' => 'Belongs Elsewhere',
        'category' => $otherSubCategory->category_slug,
        'sub_category_id' => $otherSubCategory->id,
        'alt' => 'Belongs Elsewhere',
        'media_path' => 'portfolios/elsewhere.jpg',
        'media_type' => 'image',
    ]);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.sub-categories.gallery.destroy', [$subCategory, $portfolio]))
        ->assertNotFound();

    $this->assertDatabaseHas('portfolios', ['id' => $portfolio->id]);
});

it('requires exactly six description points when updating a sub-category', function () {
    $subCategory = PortfolioSubCategory::factory()->create();

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.sub-categories.update', $subCategory), [
            'category_slug' => $subCategory->category_slug,
            'name' => $subCategory->name,
            'description_points' => [
                ['label' => 'Only One', 'icon' => 'Palette'],
            ],
        ])
        ->assertInvalid(['description_points']);
});

it('rejects an unknown icon for description points when updating a sub-category', function () {
    $subCategory = PortfolioSubCategory::factory()->create();

    $points = array_fill(0, 6, ['label' => 'Point', 'icon' => 'NotAnAllowedIcon']);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.sub-categories.update', $subCategory), [
            'category_slug' => $subCategory->category_slug,
            'name' => $subCategory->name,
            'description_points' => $points,
        ])
        ->assertInvalid(['description_points.0.icon']);
});

it('requires a question and answer for each provided faq when updating a sub-category', function () {
    $subCategory = PortfolioSubCategory::factory()->create();

    $points = [
        ['label' => 'Custom Designs', 'icon' => 'Palette'],
        ['label' => 'Fast Turnaround', 'icon' => 'Clock'],
        ['label' => 'Expert Consultation', 'icon' => 'MessageSquare'],
        ['label' => 'Source Files Included', 'icon' => 'FileText'],
        ['label' => 'Commercial License', 'icon' => 'Shield'],
        ['label' => 'Revisions Guaranteed', 'icon' => 'CheckCircle'],
    ];

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.sub-categories.update', $subCategory), [
            'category_slug' => $subCategory->category_slug,
            'name' => $subCategory->name,
            'description_points' => $points,
            'faqs' => [
                ['question' => 'Only a question, no answer'],
            ],
        ])
        ->assertInvalid(['faqs.0.answer']);
});

it('persists plans and faqs when updating a sub-category', function () {
    $subCategory = PortfolioSubCategory::factory()->create();

    $points = [
        ['label' => 'Custom Designs', 'icon' => 'Palette'],
        ['label' => 'Fast Turnaround', 'icon' => 'Clock'],
        ['label' => 'Expert Consultation', 'icon' => 'MessageSquare'],
        ['label' => 'Source Files Included', 'icon' => 'FileText'],
        ['label' => 'Commercial License', 'icon' => 'Shield'],
        ['label' => 'Revisions Guaranteed', 'icon' => 'CheckCircle'],
    ];

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.sub-categories.update', $subCategory), [
            'category_slug' => $subCategory->category_slug,
            'name' => $subCategory->name,
            'slug' => $subCategory->slug,
            'description_points' => $points,
            'plans' => [
                'basic' => ['price' => '$50', 'delivery' => '2 Days', 'features' => ['One feature']],
            ],
            'faqs' => [
                ['question' => 'How long does it take?', 'answer' => 'About two days.'],
            ],
        ])
        ->assertRedirect(route('admin.sub-categories.index'));

    $subCategory->refresh();

    expect($subCategory->plans['basic']['price'])->toBe('$50');
    expect($subCategory->faqs[0]['question'])->toBe('How long does it take?');
    expect($subCategory->description_points)->toHaveCount(6);
});

it('saves a sub-category without plans or description points and leaves the stored ones alone', function () {
    $points = [['label' => 'A clear brief before work starts']];
    $subCategory = PortfolioSubCategory::factory()->create(['description_points' => $points]);
    $plans = $subCategory->plans;

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.sub-categories.update', $subCategory), [
            'category_slug' => $subCategory->category_slug,
            'name' => 'A new name',
            'slug' => $subCategory->slug,
        ])
        ->assertSessionHasNoErrors();

    $subCategory->refresh();

    expect($subCategory->name)->toBe('A new name')
        ->and($subCategory->description_points)->toBe($points)
        ->and($subCategory->plans)->toBe($plans);
});

it('removes the last faq when the form sends none', function () {
    $subCategory = PortfolioSubCategory::factory()->create(['faqs' => [['question' => 'Old?', 'answer' => 'Yes.']]]);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.sub-categories.update', $subCategory), [
            'category_slug' => $subCategory->category_slug,
            'name' => $subCategory->name,
            'slug' => $subCategory->slug,
        ])
        ->assertSessionHasNoErrors();

    expect($subCategory->refresh()->faqs)->toBe([]);
});
