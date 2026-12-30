<?php

use App\Jobs\ConvertPortfolioMedia;
use App\Models\Admin;
use App\Models\AuditLog;
use App\Models\PageContent;
use App\Support\Media\PortfolioMediaConverter;
use App\Support\Pages\PageDefaults;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Storage::fake('public');
    Cache::flush();
    $this->mother = Admin::factory()->create(['is_super_admin' => true]);
});

function aboutBody(array $extra = []): array
{
    return array_replace_recursive([
        'kicker' => 'Who we are',
        'heading' => 'We make things.',
        'md' => ['kicker' => 'Message', 'heading' => 'Hello', 'quote' => 'A quote.', 'paragraphs' => ['One.', 'Two.'], 'name' => 'Md. Test', 'title' => 'MD'],
        'team' => [['name' => 'Ayesha', 'role' => 'Designer']],
    ], $extra);
}

/** A real picture on disk (the framework's fake files take their type from the name). */
function pagePicture(string $name = 'photo.png', int $width = 3000, int $height = 2000): UploadedFile
{
    $path = tempnam(sys_get_temp_dir(), 'pg');
    $image = imagecreatetruecolor($width, $height);
    imagepng($image, $path);

    return new UploadedFile($path, $name, 'image/png', null, true);
}

it('shows the text the pages had before, until someone saves', function () {
    $this->get('/privacy-policy')->assertInertia(fn (Assert $page) => $page->where('sections.0.title', 'Overview')->has('sections', 6));
    $this->get('/terms-conditions')->assertInertia(fn (Assert $page) => $page->where('sections.0.title', 'Engagement')->has('sections', 5));
    $this->get('/about-us')->assertInertia(fn (Assert $page) => $page
        ->where('page.heading', PageDefaults::for('about')['heading'])
        ->where('page.md.name', 'Md. Asaduzzaman')
        ->where('page.md.image', null)
        ->has('page.team', 15));
});

it('opens the editing screen with all three pages', function () {
    $this->actingAs($this->mother, 'admin')->get(route('admin.site-pages.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/SitePages/Index')
            ->where('pages.about.saved', false)
            ->has('pages.privacy.content.sections', 6)
            ->has('pages.terms.content.sections', 5));
});

it('saves the About Us page and the website shows it at once', function () {
    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody())
        ->assertSessionHasNoErrors()->assertSessionHas('success');

    auth('admin')->logout();
    $this->get('/about-us')->assertInertia(fn (Assert $page) => $page
        ->where('page.heading', 'We make things.')
        ->where('page.md.paragraphs', ['One.', 'Two.'])
        ->has('page.team', 1)
        ->where('page.team.0.name', 'Ayesha'));
});

it('keeps a new picture for the background conversion instead of converting it in the request', function () {
    Queue::fake();
    Storage::fake('local');

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody([
        'md' => ['image_file' => pagePicture('md.png')],
        'team' => [['name' => 'Ayesha', 'role' => 'Designer', 'photo_file' => pagePicture('team.png')]],
    ]))->assertSessionHasNoErrors();

    $content = PageContent::contentFor('about');
    $row = PageContent::where('key', 'about')->first();

    expect($content['md']['image_status'])->toBe('processing')
        ->and($content['md'])->not->toHaveKey('image')
        ->and($content['team'][0]['photo_status'])->toBe('processing');
    Storage::disk('local')->assertExists($content['md']['image_source']);
    Storage::disk('local')->assertExists($content['team'][0]['photo_source']);
    Queue::assertPushed(ConvertPortfolioMedia::class, 2);
    Queue::assertPushed(ConvertPortfolioMedia::class, fn ($job) => $job->target === 'about' && $job->id === $row->id && $job->source === $content['md']['image_source']);

    // nothing is shown on the website until the picture is Ready
    auth('admin')->logout();
    $this->get('/about-us')->assertInertia(fn (Assert $page) => $page->where('page.md.image', null)->where('page.team.0.photo', null));
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('converts the pictures to WebP at the size they are shown, and the website then shows them', function () {
    Queue::fake();
    Storage::fake('local');

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody([
        'md' => ['image_file' => pagePicture('md.png')],
        'team' => [['name' => 'Ayesha', 'role' => 'Designer', 'photo_file' => pagePicture('team.png')]],
    ]))->assertSessionHasNoErrors();

    $before = PageContent::contentFor('about');
    $row = PageContent::where('key', 'about')->first();
    $stamp = $row->updated_at->getTimestamp();

    foreach ([$before['md']['image_source'], $before['team'][0]['photo_source']] as $source) {
        (new ConvertPortfolioMedia('about', $row->id, $source))->handle(app(PortfolioMediaConverter::class));
    }

    $content = PageContent::contentFor('about');
    $mdPath = $content['md']['image'];
    $photoPath = $content['team'][0]['photo'];

    expect($mdPath)->toStartWith('pages/about/')->toEndWith('.webp')
        ->and($photoPath)->toStartWith('pages/team/')->toEndWith('.webp')
        ->and($content['md'])->not->toHaveKeys(['image_status', 'image_source', 'image_error'])
        ->and($content['team'][0])->not->toHaveKeys(['photo_status', 'photo_source']);

    foreach ([[$mdPath, 1000], [$photoPath, 800]] as [$path, $edge]) {
        Storage::disk('public')->assertExists($path);
        [$width, $height] = getimagesizefromstring(Storage::disk('public')->get($path));
        expect(max($width, $height))->toBeLessThanOrEqual($edge);
    }

    // the upload that waited is gone, and a screen that is open is not told "someone else changed this"
    expect(Storage::disk('local')->allFiles('portfolio-media'))->toBe([])
        ->and($row->fresh()->updated_at->getTimestamp())->toBe($stamp);

    auth('admin')->logout();
    $this->get('/about-us')->assertInertia(fn (Assert $page) => $page
        ->where('page.md.image', Storage::disk('public')->url($mdPath))
        ->where('page.team.0.photo', Storage::disk('public')->url($photoPath)));
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('puts a photo on the right person even if the team was reordered while it converted', function () {
    Queue::fake();
    Storage::fake('local');

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody([
        'team' => [['name' => 'Ayesha', 'role' => 'Designer', 'photo_file' => pagePicture('a.png', 600, 600)]],
    ]));
    $saved = PageContent::contentFor('about');
    $ayesha = $saved['team'][0];
    $source = $ayesha['photo_source'];

    // saved again: Rahim first, Ayesha second (her upload is still waiting)
    $this->put(route('admin.site-pages.update', 'about'), aboutBody([
        'team' => [['name' => 'Rahim', 'role' => 'Editor'], ['id' => $ayesha['id'], 'name' => 'Ayesha K.', 'role' => 'Designer']],
    ]))->assertSessionHasNoErrors();

    $now = PageContent::contentFor('about');
    expect($now['team'][1]['id'])->toBe($ayesha['id'])->and($now['team'][1]['photo_status'])->toBe('processing');

    (new ConvertPortfolioMedia('about', PageContent::where('key', 'about')->value('id'), $source))->handle(app(PortfolioMediaConverter::class));

    $done = PageContent::contentFor('about');
    expect($done['team'][0]['name'])->toBe('Rahim')->and($done['team'][0])->not->toHaveKey('photo')
        ->and($done['team'][1]['name'])->toBe('Ayesha K.')->and($done['team'][1]['photo'])->toEndWith('.webp');
})->skip(fn () => ! is_file((string) exec('command -v ffmpeg')), 'ffmpeg is not installed.');

it('throws away a finished picture whose person was removed meanwhile', function () {
    Queue::fake();
    Storage::fake('local');

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody([
        'team' => [['name' => 'Ayesha', 'role' => 'Designer', 'photo_file' => pagePicture('a.png', 600, 600)]],
    ]));
    $source = PageContent::contentFor('about')['team'][0]['photo_source'];
    $row = PageContent::where('key', 'about')->first();

    $body = aboutBody();
    $body['team'] = [];
    $this->put(route('admin.site-pages.update', 'about'), $body)->assertSessionHasNoErrors();

    // the waiting upload went with the person
    Storage::disk('local')->assertMissing($source);
    (new ConvertPortfolioMedia('about', $row->id, $source))->handle(app(PortfolioMediaConverter::class));

    expect(Storage::disk('public')->allFiles('pages'))->toBe([]);
});

it('shows Failed with the reason and keeps the old picture when a conversion fails', function () {
    Queue::fake();
    Storage::fake('local');
    Storage::disk('public')->put('pages/about/old.webp', 'old');

    PageContent::create(['key' => 'about', 'content' => ['md' => ['image' => 'pages/about/old.webp', 'image_status' => 'processing', 'image_source' => 'portfolio-media/uploads/x.png']] + PageDefaults::for('about')]);
    $row = PageContent::where('key', 'about')->first();

    (new ConvertPortfolioMedia('about', $row->id, 'portfolio-media/uploads/x.png'))->failed(new RuntimeException('boom'));

    $md = PageContent::where('key', 'about')->first()->content['md'];
    expect($md['image'])->toBe('pages/about/old.webp')->and($md['image_status'])->toBe('failed')->and($md['image_error'])->toContain('too long')
        ->and($md)->not->toHaveKey('image_source');
    Storage::disk('public')->assertExists('pages/about/old.webp');
});

it('takes a picture in any format but refuses a video, an SVG or a document', function (UploadedFile $file) {
    Queue::fake();

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody(['md' => ['image_file' => $file]]))
        ->assertInvalid(['md.image_file']);

    expect(PageContent::count())->toBe(0);
    Queue::assertNothingPushed();
})->with([
    'an SVG' => fn () => UploadedFile::fake()->createWithContent('md.svg', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
    'a PHP file' => fn () => UploadedFile::fake()->createWithContent('md.php', '<?php echo 1;'),
    'a PDF' => fn () => UploadedFile::fake()->createWithContent('md.pdf', "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n"),
]);

it('queues pictures of other file types too', function (string $name) {
    Queue::fake();
    Storage::fake('local');
    $path = tempnam(sys_get_temp_dir(), 'pg');
    imagepng(imagecreatetruecolor(40, 40), $path);

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody(['md' => ['image_file' => new UploadedFile($path, $name, 'image/png', null, true)]]))
        ->assertSessionHasNoErrors();

    expect(PageContent::contentFor('about')['md']['image_status'])->toBe('processing');
})->with(['photo.png', 'photo.jpg']);

it('removes a picture, finished or still waiting, and deletes its file', function () {
    Queue::fake();
    Storage::fake('local');
    Storage::disk('public')->put('pages/about/done.webp', 'x');
    Storage::disk('local')->put('portfolio-media/uploads/wait.png', 'x');
    PageContent::create(['key' => 'about', 'content' => ['md' => ['image' => 'pages/about/done.webp', 'image_status' => 'processing', 'image_source' => 'portfolio-media/uploads/wait.png']] + PageDefaults::for('about')]);

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody(['md' => ['remove_image' => true]]))->assertSessionHasNoErrors();

    expect(PageContent::contentFor('about')['md'])->not->toHaveKeys(['image', 'image_status', 'image_source']);
    Storage::disk('public')->assertMissing('pages/about/done.webp');
    Storage::disk('local')->assertMissing('portfolio-media/uploads/wait.png');
});

it('keeps a picture that was left alone, and gives each team member an id that stays', function () {
    Queue::fake();
    Storage::disk('public')->put('pages/team/kept.webp', 'x');
    PageContent::create(['key' => 'about', 'content' => ['team' => [['id' => 'abc', 'name' => 'Ayesha', 'role' => 'Designer', 'photo' => 'pages/team/kept.webp']]] + PageDefaults::for('about')]);

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody(['team' => [['id' => 'abc', 'name' => 'Ayesha', 'role' => 'Lead']]]))->assertSessionHasNoErrors();

    $member = PageContent::contentFor('about')['team'][0];
    expect($member['id'])->toBe('abc')->and($member['photo'])->toBe('pages/team/kept.webp')->and($member['role'])->toBe('Lead');
    Storage::disk('public')->assertExists('pages/team/kept.webp');
});

it('never trusts a picture path or an id sent by the browser', function () {
    Queue::fake();
    Storage::disk('public')->put('private/secret.png', 'x');

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody([
        'team' => [['id' => 'not-mine', 'name' => 'Ayesha', 'role' => 'Designer', 'photo' => 'private/secret.png', 'photo_source' => 'private/secret.png']],
    ]))->assertSessionHasNoErrors();

    $member = PageContent::contentFor('about')['team'][0];
    expect($member)->not->toHaveKeys(['photo', 'photo_source', 'photo_status'])->and($member['id'])->not->toBe('not-mine');
    Storage::disk('public')->assertExists('private/secret.png');
});

it('hides the team section when there are no members', function () {
    $body = aboutBody();
    $body['team'] = [];

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), $body)->assertSessionHasNoErrors();

    auth('admin')->logout();
    $this->get('/about-us')->assertInertia(fn (Assert $page) => $page->where('page.team', []));
});

it('tells what is missing on the About Us page in plain words', function () {
    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'about'), aboutBody(['heading' => '', 'md' => ['name' => ''], 'team' => [['name' => '', 'role' => 'x']]]))
        ->assertInvalid(['heading', 'md.name', 'team.0.name']);
});

it('saves the Privacy Policy and the Terms as sections with a contents id made from each title', function () {
    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'privacy'), ['sections' => [
        ['title' => 'Cookies & Data', 'body' => ['We use cookies.', '', 'Second.']],
        ['title' => 'Cookies & Data', 'body' => ['Same title again.']],
    ]])->assertSessionHasNoErrors();

    auth('admin')->logout();
    $this->get('/privacy-policy')->assertInertia(fn (Assert $page) => $page
        ->has('sections', 2)
        ->where('sections.0.id', 'cookies-data')
        ->where('sections.0.body', ['We use cookies.', 'Second.'])
        ->where('sections.1.id', 'cookies-data-2'));

    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'terms'), ['sections' => [['title' => 'Only one', 'body' => ['Text.']]]])->assertSessionHasNoErrors();
    auth('admin')->logout();
    $this->get('/terms-conditions')->assertInertia(fn (Assert $page) => $page->has('sections', 1)->where('sections.0.title', 'Only one'));
});

it('keeps the automated-replies section of the Privacy page from clashing with a written one', function () {
    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'privacy'), ['sections' => [['title' => 'Automated chat replies', 'body' => ['Text.']]]])->assertSessionHasNoErrors();

    expect(PageContent::contentFor('privacy')['sections'][0]['id'])->toBe('automated-chat-replies-2');
});

it('refuses a legal page with no section, an untitled section or one with no paragraph', function (array $sections) {
    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'terms'), ['sections' => $sections])->assertInvalid();

    expect(PageContent::count())->toBe(0);
})->with([
    'no section' => [[]],
    'no title' => [[['title' => '', 'body' => ['Text.']]]],
    'no paragraph' => [[['title' => 'A', 'body' => []]]],
    'only empty paragraphs' => [[['title' => 'A', 'body' => ['', '  ']]]],
]);

it('knows only the three pages', function () {
    $this->actingAs($this->mother, 'admin')->put('/admin/site-pages/contact', ['sections' => []])->assertNotFound();
});

it('refuses a save when someone else changed the page in the meantime', function () {
    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'terms'), ['sections' => [['title' => 'Mine', 'body' => ['Text.']]]]);
    PageContent::where('key', 'terms')->update(['updated_at' => now()->addMinute()]);

    $this->put(route('admin.site-pages.update', 'terms'), ['_version' => 1, 'sections' => [['title' => 'Stale', 'body' => ['Text.']]]])->assertInvalid(['_version']);

    expect(PageContent::contentFor('terms')['sections'][0]['title'])->toBe('Mine');
});

it('writes who changed a page to the audit trail', function () {
    $this->actingAs($this->mother, 'admin')->put(route('admin.site-pages.update', 'terms'), ['sections' => [['title' => 'One', 'body' => ['Text.']]]]);
    $this->put(route('admin.site-pages.update', 'terms'), ['sections' => [['title' => 'Two', 'body' => ['Text.']]]]);

    $logs = AuditLog::on('pgsql')->where('auditable_type', (new PageContent)->getMorphClass())->pluck('action');

    expect($logs->all())->toContain('created', 'updated');
});

it('lets anyone holding the page permission open and edit the pages', function () {
    $allowed = Admin::factory()->regular()->create(['module_permissions' => ['site-pages']]);

    $this->actingAs($allowed, 'admin')->get(route('admin.site-pages.index'))->assertOk();
    $this->put(route('admin.site-pages.update', 'terms'), ['sections' => [['title' => 'One', 'body' => ['Text.']]]])->assertSessionHasNoErrors();
});

it('keeps out anyone without the page permission', function () {
    $other = Admin::factory()->regular()->create(['module_permissions' => ['faqs']]);

    $this->actingAs($other, 'admin')->get(route('admin.site-pages.index'))->assertForbidden();
    $this->put(route('admin.site-pages.update', 'terms'), ['sections' => [['title' => 'Hacked', 'body' => ['Text.']]]])->assertForbidden();
    expect(PageContent::count())->toBe(0);
});

it('keeps visitors out of the editing screen', function () {
    $this->get(route('admin.site-pages.index'))->assertRedirect();
    $this->put(route('admin.site-pages.update', 'terms'), ['sections' => []])->assertRedirect();
});
