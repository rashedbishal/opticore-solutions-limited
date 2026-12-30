<?php

use App\Jobs\ConvertHomeVideo;
use App\Models\Admin;
use App\Models\HomeVideo;
use App\Support\HomeVideos\HomeVideoConverter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');
    Storage::fake('public');
    Queue::fake();
    $this->admin = Admin::factory()->withPermissions(['home-videos'])->create();
});

/** A real temporary file, so its type is read from what is inside (a fake upload reports the type of its name). */
function realUpload(string $name, string $content): UploadedFile
{
    $path = tempnam(sys_get_temp_dir(), 'hv');
    file_put_contents($path, $content);

    return new UploadedFile($path, $name, null, null, true);
}

function upload(string $name, string $content, string $list = 'reels')
{
    return test()->actingAs(test()->admin, 'admin')->post(route('admin.home-videos.store'), [
        'list' => $list,
        'file' => realUpload($name, $content),
    ]);
}

it('refuses a playlist, text, script or SVG file posing as a video', function (string $name, string $content) {
    upload($name, $content)->assertInvalid(['file']);

    expect(HomeVideo::count())->toBe(0);
    Queue::assertNotPushed(ConvertHomeVideo::class);
})->with([
    'an HLS playlist that points at a local file' => ['clip.mp4', "#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:1,\nfile:///etc/passwd\n#EXT-X-ENDLIST\n"],
    'an ffconcat list' => ['clip.mp4', "ffconcat version 1.0\nfile '/etc/passwd'\n"],
    'a playlist that calls a web address' => ['clip.m3u8', "#EXTM3U\n#EXTINF:1,\nhttp://127.0.0.1:8000/\n"],
    'a text file' => ['clip.mp4', 'just some words'],
    'a PHP script' => ['clip.mp4', '<?php echo 1;'],
    'an SVG picture' => ['logo.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'],
]);

it('accepts a real video', function () {
    upload('clip.mp4', file_get_contents(base_path('tests/Fixtures/tiny.mp4')))->assertSessionHasNoErrors();

    expect(HomeVideo::count())->toBe(1);
    Queue::assertPushed(ConvertHomeVideo::class);
});

it('accepts a real picture in the swarm and keeps pictures out of the reels', function () {
    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==');

    upload('dot.png', $png, 'swarm')->assertSessionHasNoErrors();
    upload('dot.png', $png, 'reels')->assertInvalid(['file']);

    expect(HomeVideo::count())->toBe(1);
});

it('does not let ffmpeg follow a playlist to another file, even if one got onto the server', function () {
    if (! is_file((string) exec('command -v ffmpeg'))) {
        $this->markTestSkipped('ffmpeg is not installed.');
    }

    // a secret the playlist tries to pull in, and a "video" that is only a list pointing at it
    Storage::disk('local')->put('secret.mp4', file_get_contents(base_path('tests/Fixtures/tiny.mp4')));
    $secret = Storage::disk('local')->path('secret.mp4');
    Storage::disk('local')->put('home-videos/uploads/list.mp4', "ffconcat version 1.0\nfile '{$secret}'\n");

    $video = HomeVideo::create([
        'list' => 'reels', 'kind' => HomeVideo::VIDEO, 'title' => 'x', 'status' => HomeVideo::PROCESSING,
        'source_path' => 'home-videos/uploads/list.mp4', 'sort_order' => 1, 'is_active' => true,
    ]);

    expect(fn () => app(HomeVideoConverter::class)->convert($video))->toThrow(RuntimeException::class);
});

it('still converts a real video', function () {
    if (! is_file((string) exec('command -v ffmpeg'))) {
        $this->markTestSkipped('ffmpeg is not installed.');
    }

    Storage::disk('local')->put('home-videos/uploads/real.mp4', file_get_contents(base_path('tests/Fixtures/tiny.mp4')));
    $video = HomeVideo::create([
        'list' => 'reels', 'kind' => HomeVideo::VIDEO, 'title' => 'x', 'status' => HomeVideo::PROCESSING,
        'source_path' => 'home-videos/uploads/real.mp4', 'sort_order' => 1, 'is_active' => true,
    ]);

    app(HomeVideoConverter::class)->convert($video);

    expect($video->fresh()->status)->toBe(HomeVideo::READY)->and($video->fresh()->width)->toBeGreaterThan(0);
})->skip(fn () => config('filesystems.disks.public.driver') !== 'local');
