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
                'title' => $video->title,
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
            'maxPerList' => (int) config('home-videos.max_per_list'),
            'maxUploadKb' => (int) config('home-videos.max_upload_kb'),
            'maxSeconds' => (int) config('home-videos.max_seconds'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'list' => ['required', Rule::in(config('home-videos.lists'))],
            'title' => ['nullable', 'string', 'max:120'],
            'file' => ['required', 'file', 'max:'.config('home-videos.max_upload_kb')],
        ]);

        $limit = (int) config('home-videos.max_per_list');

        if (HomeVideo::where('list', $data['list'])->count() >= $limit) {
            throw ValidationException::withMessages(['file' => "A list holds at most {$limit} videos. Delete one first."]);
        }

        /** @var UploadedFile $file */
        $file = $request->file('file');

        $video = DB::transaction(fn () => HomeVideo::create([
            'list' => $data['list'],
            'title' => $this->titleFor($data['title'] ?? null, $file),
            'status' => HomeVideo::PROCESSING,
            'source_path' => $this->keepUpload($file),
            'sort_order' => (int) HomeVideo::where('list', $data['list'])->max('sort_order') + 1,
            'is_active' => true,
        ]));

        ConvertHomeVideo::dispatch($video->id)->afterCommit();

        return back()->with('success', 'Video uploaded. It is being converted; it goes live when it shows Ready.');
    }

    public function update(Request $request, HomeVideo $homeVideo): RedirectResponse
    {
        // (Inertia sends a form with a file as a POST with _method=PUT)
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'is_active' => ['required', 'boolean'],
            'file' => ['nullable', 'file', 'max:'.config('home-videos.max_upload_kb')],
        ]);

        $homeVideo->update(['title' => $data['title'], 'is_active' => $data['is_active']]);

        if ($request->hasFile('file')) {
            // a new file replaces the old one: the old files go, and the new one is converted
            $homeVideo->deleteFiles();
            $homeVideo->update([
                'status' => HomeVideo::PROCESSING,
                'source_path' => $this->keepUpload($request->file('file')),
                'video_path' => null, 'poster_path' => null, 'width' => null, 'height' => null,
                'duration' => null, 'size_bytes' => null, 'error' => null,
            ]);

            ConvertHomeVideo::dispatch($homeVideo->id)->afterCommit();

            return back()->with('success', 'Video updated. The new file is being converted.');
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

    private function keepUpload(UploadedFile $file): string
    {
        return $file->store('home-videos/uploads', 'local');
    }

    private function titleFor(?string $title, UploadedFile $file): string
    {
        $title = trim((string) $title);

        return $title !== '' ? $title : mb_substr(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME), 0, 120);
    }
}
