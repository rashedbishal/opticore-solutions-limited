<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ConvertHomeVideo;
use App\Models\HomeVideo;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * CMS: Website > Home videos. The videos the new home page plays, in two lists: the circling reels and the video
 * tile swarm. An upload of any format is converted to WebM in the background (ConvertHomeVideo).
 */
class HomeVideoController extends Controller
{
    public function index(): Response
    {
        $lists = [];

        foreach (config('home-videos.lists') as $list) {
            $lists[$list] = HomeVideo::query()->inList($list)->get()->map(fn (HomeVideo $video) => [
                'id' => $video->id,
                'kind' => $video->kind,
                'title' => $video->title,
                'description' => $video->description,
                'status' => $video->status,
                'error' => $video->error,
                'is_active' => $video->is_active,
                'url' => $video->url(),
                'poster' => $video->posterUrl(),
                'duration' => $video->duration,
                'size_bytes' => $video->size_bytes,
                'width' => $video->width,
                'height' => $video->height,
            ])->values();
        }

        return Inertia::render('Admin/HomeVideos/Index', [
            'lists' => $lists,
            'maxImageKb' => (int) config('home-videos.max_image_upload_kb'),
            'maxUploadKb' => (int) config('home-videos.max_upload_kb'),
            'maxDescription' => (int) config('home-videos.max_description'),
            'maxSeconds' => (int) config('home-videos.max_seconds'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'list' => ['required', Rule::in(config('home-videos.lists'))],
            'title' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:'.config('home-videos.max_description')],
            'file' => ['required', 'file', 'max:'.config('home-videos.max_upload_kb')],
        ]);

        /** @var UploadedFile $file */
        $file = $request->file('file');
        $kind = $this->checkKind($file, $data['list']);

        $video = DB::transaction(fn () => HomeVideo::create([
            'list' => $data['list'],
            'kind' => $kind,
            'title' => $this->titleFor($data['title'] ?? null, $file),
            'description' => $this->cleanText($data['description'] ?? null),
            'status' => HomeVideo::PROCESSING,
            'source_path' => $this->keepUpload($file),
            'sort_order' => (int) HomeVideo::where('list', $data['list'])->max('sort_order') + 1,
            'is_active' => true,
        ]));

        ConvertHomeVideo::dispatch($video->id)->afterCommit();

        return back()->with('success', ($kind === HomeVideo::IMAGE ? 'Image' : 'Video').' uploaded. It is being converted; it goes live when it shows Ready.');
    }

    public function update(Request $request, HomeVideo $homeVideo): RedirectResponse
    {
        // (Inertia sends a form with a file as a POST with _method=PUT)
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:'.config('home-videos.max_description')],
            'is_active' => ['required', 'boolean'],
            'file' => ['nullable', 'file', 'max:'.config('home-videos.max_upload_kb')],
        ]);

        $homeVideo->update([
            'title' => $data['title'],
            'is_active' => $data['is_active'],
        ]);

        // (the description is only changed when the form sent it: the active switch in the list does not)
        if (array_key_exists('description', $data)) {
            $homeVideo->update(['description' => $this->cleanText($data['description'])]);
        }

        if ($request->hasFile('file')) {
            // a new file replaces the old one: the old files go, and the new one is converted
            $kind = $this->checkKind($request->file('file'), $homeVideo->list);
            $homeVideo->deleteFiles();
            $homeVideo->update([
                'kind' => $kind,
                'status' => HomeVideo::PROCESSING,
                'source_path' => $this->keepUpload($request->file('file')),
                'video_path' => null, 'poster_path' => null, 'width' => null, 'height' => null,
                'duration' => null, 'size_bytes' => null, 'error' => null,
            ]);

            ConvertHomeVideo::dispatch($homeVideo->id)->afterCommit();

            return back()->with('success', 'The new file is being converted.');
        }

        return back()->with('success', 'Video updated.');
    }

    public function destroy(HomeVideo $homeVideo): RedirectResponse
    {
        $homeVideo->deleteFiles();
        $homeVideo->delete();

        return back()->with('success', 'Video deleted.');
    }

    /** Moves a video one place up or down in its list. */
    public function move(Request $request, HomeVideo $homeVideo): RedirectResponse
    {
        $direction = $request->validate(['direction' => ['required', Rule::in(['up', 'down'])]])['direction'];

        DB::transaction(function () use ($homeVideo, $direction) {
            $ordered = HomeVideo::query()->inList($homeVideo->list)->lockForUpdate()->get()->values();
            $at = $ordered->search(fn (HomeVideo $video) => $video->id === $homeVideo->id);
            $to = $direction === 'up' ? $at - 1 : $at + 1;

            if ($at === false || ! isset($ordered[$to])) {
                return;
            }

            $moved = $ordered->splice($at, 1)->all();
            $ordered->splice($to, 0, $moved);
            $ordered->values()->each(fn (HomeVideo $video, int $position) => $video->sort_order !== $position + 1
                ? $video->update(['sort_order' => $position + 1])
                : null);
        });

        return back();
    }

    /**
     * Whether the upload is a video or an image (by what the file really is). Images are only for the swarm, and are
     * smaller than videos may be.
     */
    private function checkKind(UploadedFile $file, string $list): string
    {
        $this->mustBeVideoOrImage($file);

        if (! str_starts_with((string) $file->getMimeType(), 'image/')) {
            return HomeVideo::VIDEO;
        }

        if ($list !== 'swarm') {
            throw ValidationException::withMessages(['file' => 'The reels take videos only. Images can be added to the swarm.']);
        }

        if ($file->getSize() > (int) config('home-videos.max_image_upload_kb') * 1024) {
            throw ValidationException::withMessages(['file' => 'The image is larger than '.(int) (config('home-videos.max_image_upload_kb') / 1024).' MB.']);
        }

        return HomeVideo::IMAGE;
    }

    /**
     * What the file really is (read from its content, not its name) must be a video or a picture. Anything else, such
     * as a text or playlist file, is refused before ffmpeg ever opens it.
     */
    private function mustBeVideoOrImage(UploadedFile $file): void
    {
        $mime = (string) $file->getMimeType();
        $isMedia = (str_starts_with($mime, 'video/') || (str_starts_with($mime, 'image/') && $mime !== 'image/svg+xml'))
            || in_array($mime, ['application/mp4', 'application/x-matroska', 'application/ogg'], true);

        if (! $isMedia) {
            throw ValidationException::withMessages(['file' => 'Upload a video (MP4, MOV, WebM and similar) or, for the swarm, a picture (JPG, PNG, WebP, GIF). This file is neither.']);
        }
    }

    private function keepUpload(UploadedFile $file): string
    {
        return $file->store('home-videos/uploads', 'local');
    }

    private function cleanText(?string $text): ?string
    {
        $text = trim((string) $text);

        return $text === '' ? null : $text;
    }

    private function titleFor(?string $title, UploadedFile $file): string
    {
        $title = trim((string) $title);

        return $title !== '' ? $title : mb_substr(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME), 0, 120);
    }
}
