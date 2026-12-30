<?php

use App\Jobs\ConvertPortfolioMedia;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\PortfolioSubCategory;
use App\Models\Service;
use App\Models\ServiceField;
use App\Models\ServicePreview;
use App\Support\Media\PortfolioMediaConverter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->editor = Admin::factory()->withPermissions(['services'])->create();
    $this->category = Category::factory()->create();
});

function serviceFor(Category $category, array $overrides = []): Service
{
    return Service::create(array_merge(['category_id' => $category->id, 'name' => 'Video Editing', 'slug' => 'video-editing'], $overrides));
}

function formPayload(Service $service, array $fields, array $overrides = []): array
{
    return array_merge([
        'category_id' => $service->category_id,
        'name' => $service->name,
        'slug' => $service->slug,
        'is_active' => true,
        'fields' => $fields,
    ], $overrides);
}

it('keeps the services screens away from guests and from admins without the permission', function () {
    $service = serviceFor($this->category);

    $this->get(route('admin.services.index'))->assertRedirect(route('admin.login'));

    $nobody = Admin::factory()->withPermissions(['blogs'])->create();
    $this->actingAs($nobody, 'admin')->get(route('admin.services.index'))->assertForbidden();
    $this->actingAs($nobody, 'admin')->put(route('admin.services.update', $service), formPayload($service, []))->assertForbidden();
    $this->actingAs($nobody, 'admin')->post(route('admin.services.publish', $service))->assertForbidden();
    $this->actingAs($nobody, 'admin')->delete(route('admin.services.destroy', $service))->assertForbidden();
});

it('lists services for staff with the permission', function () {
    serviceFor($this->category);

    $this->actingAs($this->editor, 'admin')->get(route('admin.services.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Service/Index')
            ->has('services.data', 1)
            ->where('services.data.0.name', 'Video Editing')
            ->where('services.data.0.published_version', null));
});

it('creates a service and makes the slug from the name', function () {
    $this->actingAs($this->editor, 'admin')
        ->post(route('admin.services.store'), ['category_id' => $this->category->id, 'name' => 'Logo Design Pro', 'is_active' => true])
        ->assertRedirect();

    expect(Service::where('slug', 'logo-design-pro')->exists())->toBeTrue();
});

it('rejects a service in an unknown category or with a taken slug', function () {
    serviceFor($this->category);

    $this->actingAs($this->editor, 'admin')
        ->post(route('admin.services.store'), ['category_id' => 999999, 'name' => 'X'])
        ->assertSessionHasErrors('category_id');

    $this->actingAs($this->editor, 'admin')
        ->post(route('admin.services.store'), ['category_id' => $this->category->id, 'name' => 'Video Editing'])
        ->assertSessionHasErrors('slug');
});

it('saves the draft questions and replaces the old list', function () {
    $service = serviceFor($this->category);
    $fields = [
        ['key' => 'platform', 'label' => 'Platform', 'type' => 'choice', 'required' => true, 'options' => [['value' => 'ig', 'label' => 'Instagram'], ['value' => 'yt', 'label' => 'YouTube']]],
        ['key' => 'aspect', 'label' => 'Aspect', 'type' => 'text', 'show_if_field' => 'platform', 'show_if_equals' => 'ig'],
        ['key' => 'seconds', 'label' => 'Seconds', 'type' => 'number', 'config' => ['min' => 5, 'max' => '']],
    ];

    $this->actingAs($this->editor, 'admin')->put(route('admin.services.update', $service), formPayload($service, $fields))->assertRedirect();

    $saved = $service->fields()->get();
    expect($saved->pluck('key')->all())->toBe(['platform', 'aspect', 'seconds'])
        ->and($saved[0]->required)->toBeTrue()
        ->and($saved[1]->show_if_equals)->toBe('ig')
        ->and($saved[2]->config)->toBe(['min' => 5]);

    $this->actingAs($this->editor, 'admin')->put(route('admin.services.update', $service), formPayload($service, [$fields[2]]))->assertRedirect();

    expect($service->fields()->pluck('key')->all())->toBe(['seconds']);
});

it('rejects bad question data', function (array $field) {
    $service = serviceFor($this->category);

    $this->actingAs($this->editor, 'admin')
        ->put(route('admin.services.update', $service), formPayload($service, [$field]))
        ->assertSessionHasErrors();

    expect($service->fields()->count())->toBe(0);
})->with([
    'bad key' => [['key' => 'Bad Key', 'label' => 'X', 'type' => 'text']],
    'unknown type' => [['key' => 'a', 'label' => 'X', 'type' => 'video']],
    'no label' => [['key' => 'a', 'type' => 'text']],
    'bad preview link' => [['key' => 'a', 'label' => 'X', 'type' => 'choice', 'options' => [['value' => 'x', 'label' => 'X', 'preview_url' => 'not a url']]]],
]);

it('rejects two questions with the same key', function () {
    $service = serviceFor($this->category);
    $field = ['key' => 'a', 'label' => 'A', 'type' => 'text'];

    $this->actingAs($this->editor, 'admin')
        ->put(route('admin.services.update', $service), formPayload($service, [$field, $field]))
        ->assertSessionHasErrors('fields.1.key');
});

it('publishes the form and shows the version on the edit screen', function () {
    $service = serviceFor($this->category);
    $service->fields()->create(['key' => 'brief', 'label' => 'Brief', 'type' => 'text', 'position' => 0]);

    $this->actingAs($this->editor, 'admin')->post(route('admin.services.publish', $service))
        ->assertSessionHas('success');

    $this->actingAs($this->editor, 'admin')->get(route('admin.services.edit', $service))
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Service/Edit')
            ->where('versions.0.version', 1)
            ->where('versions.0.published_by', $this->editor->name)
            ->has('fields', 1));
});

it('refuses to publish a broken form and says why', function () {
    $service = serviceFor($this->category);
    $service->fields()->create(['key' => 'a', 'label' => 'A', 'type' => 'text', 'show_if_field' => 'later', 'show_if_equals' => '1', 'position' => 0]);

    $this->actingAs($this->editor, 'admin')->post(route('admin.services.publish', $service))
        ->assertSessionHasErrors('publish');

    expect($service->formVersions()->count())->toBe(0);
});

it('deletes a service into the recycle bin and records the actor', function () {
    $service = serviceFor($this->category);

    $this->actingAs($this->editor, 'admin')->delete(route('admin.services.destroy', $service))->assertRedirect(route('admin.services.index'));

    $log = AuditLog::on('pgsql')->where('auditable_id', $service->id)->where('action', 'deleted')->firstOrFail();

    expect(Service::count())->toBe(0)
        ->and(Service::withTrashed()->count())->toBe(1)
        ->and($log->actor_type)->toBe('admin')
        ->and($log->actor_id)->toBe($this->editor->id);
});

it('lists the services module in the website section for staff with the permission', function () {
    $this->actingAs($this->editor, 'admin')->get('/admin/sections/website')
        ->assertInertia(fn (Assert $page) => $page->where('section.modules', fn ($modules) => collect($modules)->contains('key', 'services')));
});

it('puts a service in a sub category of its own category, and asks for one when the category has any', function () {
    $sub = PortfolioSubCategory::create([
        'category_slug' => $this->category->slug, 'name' => 'Logo', 'slug' => 'logo', 'price' => '1', 'rating' => 5, 'reviews_count' => 0,
    ]);
    $other = PortfolioSubCategory::create([
        'category_slug' => 'some-other-category', 'name' => 'Elsewhere', 'slug' => 'elsewhere', 'price' => '1', 'rating' => 5, 'reviews_count' => 0,
    ]);
    $base = ['category_id' => $this->category->id, 'name' => 'Basic', 'is_active' => true];

    $this->actingAs($this->editor, 'admin')->post(route('admin.services.store'), $base)->assertSessionHasErrors('sub_category_id');
    $this->actingAs($this->editor, 'admin')->post(route('admin.services.store'), $base + ['sub_category_id' => $other->id])->assertSessionHasErrors('sub_category_id');

    $this->actingAs($this->editor, 'admin')->post(route('admin.services.store'), $base + ['sub_category_id' => $sub->id])->assertSessionHasNoErrors();

    $service = Service::query()->where('sub_category_id', $sub->id)->firstOrFail();
    expect($service->slug)->toBe('logo-basic');   // (so two sub categories can each have a "Basic")

    // a second sub category's "Basic" does not clash
    $second = PortfolioSubCategory::create([
        'category_slug' => $this->category->slug, 'name' => 'Banner', 'slug' => 'banner', 'price' => '1', 'rating' => 5, 'reviews_count' => 0,
    ]);
    $this->actingAs($this->editor, 'admin')->post(route('admin.services.store'), $base + ['sub_category_id' => $second->id])->assertSessionHasNoErrors();
    expect(Service::query()->where('name', 'Basic')->count())->toBe(2);
});

it('saves price, delivery time and features, and a Custom service has no price', function () {
    $service = serviceFor($this->category);

    $this->actingAs($this->editor, 'admin')
        ->put(route('admin.services.update', $service), formPayload($service, [], [
            'price' => '500', 'delivery' => '3 days', 'features' => ['One concept', '  ', 'Source files'],
        ]))
        ->assertSessionHasNoErrors();

    $service->refresh();
    expect($service->price)->toBe('500')
        ->and($service->delivery)->toBe('3 days')
        ->and($service->features)->toBe(['One concept', 'Source files'])
        ->and($service->is_custom)->toBeFalse();

    $this->actingAs($this->editor, 'admin')
        ->put(route('admin.services.update', $service), formPayload($service, [], ['price' => '500', 'is_custom' => true]))
        ->assertSessionHasNoErrors();

    expect($service->refresh()->is_custom)->toBeTrue()->and($service->price)->toBeNull();
});

it('lets the name of a deleted service be used again', function () {
    serviceFor($this->category)->delete();

    $this->actingAs($this->editor, 'admin')
        ->post(route('admin.services.store'), ['category_id' => $this->category->id, 'name' => 'Video Editing'])
        ->assertSessionHasNoErrors();

    expect(Service::where('slug', 'video-editing')->count())->toBe(1);
});

it('takes a service preview of any picture or video format and converts it in the background', function () {
    Storage::fake('public');
    Storage::fake('local');
    Queue::fake();

    $response = $this->actingAs($this->editor, 'admin')->postJson(route('admin.services.previews'), ['file' => UploadedFile::fake()->create('photo.heic', 100, 'image/heic')])->assertSuccessful();
    $id = $response->json('id');

    expect($response->json('status'))->toBe('processing')->and($response->json('url'))->toBeNull();
    Queue::assertPushed(ConvertPortfolioMedia::class, fn ($job) => $job->target === 'preview' && $job->id === $id);

    $this->actingAs($this->editor, 'admin')->postJson(route('admin.services.previews'), ['file' => UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')])->assertUnprocessable();
    $this->actingAs($this->editor, 'admin')->getJson(route('admin.services.previews.status', $id))->assertSuccessful()->assertJson(['id' => $id, 'status' => 'processing']);
});

it('converts a service preview picture and gives its address when it is ready', function () {
    Storage::fake('public');
    Storage::fake('local');
    $source = UploadedFile::fake()->image('p.png', 1400, 900)->store('portfolio-media/uploads', 'local');
    $preview = ServicePreview::create(['kind' => 'image', 'status' => 'processing', 'source_path' => $source]);

    (new ConvertPortfolioMedia('preview', $preview->id, $source))->handle(app(PortfolioMediaConverter::class));

    $preview->refresh();
    expect($preview->status)->toBe('ready')->and($preview->path)->toStartWith('service-previews/')->and($preview->url())->not->toBeNull();
    Storage::disk('public')->assertExists($preview->path);
    Storage::disk('local')->assertMissing($source);
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('deletes service previews nothing uses any more, and keeps the ones a form still shows', function () {
    Storage::fake('public');
    $service = serviceFor($this->category);
    $kept = UploadedFile::fake()->image('a.webp')->store('service-previews', 'public');
    $gone = UploadedFile::fake()->image('b.webp')->store('service-previews', 'public');
    $fresh = UploadedFile::fake()->image('c.webp')->store('service-previews', 'public');
    $old = now()->subDay();
    $keptRow = ServicePreview::create(['kind' => 'image', 'status' => 'ready', 'path' => $kept]);
    $goneRow = ServicePreview::create(['kind' => 'image', 'status' => 'ready', 'path' => $gone]);
    $freshRow = ServicePreview::create(['kind' => 'image', 'status' => 'ready', 'path' => $fresh]);
    ServicePreview::query()->whereIn('id', [$keptRow->id, $goneRow->id])->update(['created_at' => $old]);

    ServiceField::create([
        'service_id' => $service->id, 'key' => 'style', 'label' => 'Style', 'type' => 'choice', 'position' => 0,
        'options' => [['value' => 'a', 'label' => 'A', 'preview_url' => Storage::disk('public')->url($kept)]],
    ]);

    ServicePreview::prune();

    Storage::disk('public')->assertExists($kept);
    Storage::disk('public')->assertMissing($gone);
    Storage::disk('public')->assertExists($fresh);
    expect(ServicePreview::query()->whereKey($goneRow->id)->exists())->toBeFalse()->and(ServicePreview::query()->whereKey($freshRow->id)->exists())->toBeTrue();
});
