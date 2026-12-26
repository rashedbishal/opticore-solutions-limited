<?php

namespace App\Jobs;

use App\Models\HomeVideo;
use App\Support\HomeVideos\HomeVideoConverter;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Converts one uploaded home page video to WebM. It runs once: if it fails, the CMS shows why, and the admin
 * uploads another file. The queue worker stops a job at 60 seconds, so this stays under that.
 */
class ConvertHomeVideo implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 58;

    public function __construct(public int $videoId)
    {
        $this->onQueue('low');
    }

    public function handle(HomeVideoConverter $converter): void
    {
        $video = HomeVideo::find($this->videoId);

        // (deleted, or replaced by a newer upload, while it waited)
        if (! $video || $video->status !== HomeVideo::PROCESSING) {
            return;
        }

        try {
            $converter->convert($video);
        } catch (Throwable $e) {
            $this->markFailed($video, $e->getMessage());
        }
    }

    /** Called when the worker had to stop the job (it ran longer than the queue allows). */
    public function failed(Throwable $e): void
    {
        $video = HomeVideo::find($this->videoId);

        if ($video && $video->status === HomeVideo::PROCESSING) {
            $this->markFailed($video, 'The conversion took too long. Upload a shorter or smaller file.');
        }
    }

    private function markFailed(HomeVideo $video, string $reason): void
    {
        if ($video->source_path) {
            Storage::disk('local')->delete($video->source_path);
        }

        $video->update(['status' => HomeVideo::FAILED, 'error' => mb_substr($reason, 0, 500), 'source_path' => null]);
    }
}
