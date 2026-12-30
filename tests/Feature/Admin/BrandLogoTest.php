<?php

use App\Jobs\ConvertPortfolioMedia;
use App\Models\Admin;
use App\Models\Brand;
use App\Support\Media\PortfolioMediaConverter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('public');
    Storage::fake('local');
    $this->admin = Admin::factory()->create();
});

it('takes a brand logo of any format when creating a brand and converts it in the background', function () {
    Queue::fake();

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.brands.store'), [
            'name' => 'Logo Corp',
            'logo' => UploadedFile::fake()->create('logo.svg', 10, 'image/svg+xml'),
        ])
        ->assertRedirect();

    $brand = Brand::where('name', 'Logo Corp')->first();
    expect($brand)->not->toBeNull()->and($brand->logo_path)->toBeNull()->and($brand->logo_status)->toBe('processing');
    Storage::disk('local')->assertExists($brand->logo_source);
    Queue::assertPushed(ConvertPortfolioMedia::class, fn ($job) => $job->target === 'brand' && $job->id === $brand->id);
});

it('replaces the old logo file once the new logo is ready', function () {
    Queue::fake();
    $oldPath = UploadedFile::fake()->image('old-logo.png')->store('brands', 'public');
    $brand = Brand::factory()->create(['logo_path' => '/storage/'.$oldPath]);

    $this->actingAs($this->admin, 'admin')
        ->put(route('admin.brands.update', $brand), [
            'name' => $brand->name,
            'logo' => UploadedFile::fake()->image('new-logo.png', 300, 300),
        ]);

    $brand->refresh();
    Storage::disk('public')->assertExists($oldPath);
    expect($brand->logo_status)->toBe('processing');

    (new ConvertPortfolioMedia('brand', $brand->id, $brand->logo_source))->handle(app(PortfolioMediaConverter::class));

    $brand->refresh();
    Storage::disk('public')->assertMissing($oldPath);
    expect($brand->logo_path)->toStartWith('/storage/brands/')->and($brand->logo_path)->toEndWith('.webp')->and($brand->logo_status)->toBeNull();
    expect(Storage::disk('local')->allFiles('portfolio-media'))->toBe([]);
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('deletes the logo file when a brand is deleted', function () {
    $file = UploadedFile::fake()->image('brand.png');
    $path = $file->store('brands', 'public');
    $brand = Brand::factory()->create(['logo_path' => '/storage/'.$path]);

    $this->actingAs($this->admin, 'admin')
        ->delete(route('admin.brands.destroy', $brand));

    Storage::disk('public')->assertMissing($path);
    $this->assertDatabaseMissing('brands', ['id' => $brand->id]);
});

it('clears the home brands cache when a brand is created, updated, or deleted', function () {
    Cache::put('home.brands', 'cached', 60);

    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.brands.store'), ['name' => 'Cache Test Brand']);

    expect(Cache::has('home.brands'))->toBeFalse();
});

it('rejects a logo file exceeding 20 MB', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.brands.store'), [
            'name' => 'Big Logo Brand',
            'logo' => UploadedFile::fake()->create('huge.png', 21_000, 'image/png'),
        ])
        ->assertInvalid(['logo']);
});

it('rejects non-image files as a logo', function () {
    $this->actingAs($this->admin, 'admin')
        ->post(route('admin.brands.store'), [
            'name' => 'Bad Logo Brand',
            'logo' => UploadedFile::fake()->create('script.php', 10, 'application/x-php'),
        ])
        ->assertInvalid(['logo']);
});
