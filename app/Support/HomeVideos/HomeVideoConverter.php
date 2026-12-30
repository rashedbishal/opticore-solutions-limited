<?php

namespace App\Support\HomeVideos;

use App\Models\HomeVideo;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

/**
 * Turns an uploaded video of any format into the small, silent WebM the new home page plays (CMS: Website > Home
 * videos), and makes a still of it for the CMS. It runs inside a queued job (ConvertHomeVideo), whose worker stops
 * a job at 60 seconds, so ffmpeg gets fast VP9 settings and its own shorter time limit.
 */
class HomeVideoConverter
{
    /**
     * Every ffmpeg and ffprobe call may open plain local files only. Without this, a "video" that is really a playlist
     * (HLS, concat) could make the server read another file or call a web address.
     */
    private const LOCAL_ONLY = ['-protocol_whitelist', 'file'];

    public function convert(HomeVideo $video): void
    {
        $source = Storage::disk('local')->path((string) $video->source_path);

        if (! is_file($source)) {
            throw new RuntimeException('The uploaded file is no longer on the server. Upload it again.');
        }

        $this->ensureToolsExist();

        if ($video->isImage()) {
            $this->convertImage($video, $source);

            return;
        }

        $this->probe($source);

        $disk = Storage::disk(config('home-videos.disk'));
        $directory = trim((string) config('home-videos.directory'), '/');
        $disk->makeDirectory($directory);
        $name = $video->id.'-'.bin2hex(random_bytes(4));
        $videoPath = "{$directory}/{$name}.webm";
        $posterPath = "{$directory}/{$name}.jpg";
        $target = $disk->path($videoPath);
        $poster = $disk->path($posterPath);

        try {
            $this->encode($source, $target);
            $this->still($target, $poster);
            $info = $this->probe($target);
            $this->shareWithWebServer([dirname($target) => 0775, $target => 0664, $poster => 0664]);
        } catch (\Throwable $e) {
            $disk->delete([$videoPath, $posterPath]);

            throw $e;
        }

        $video->update([
            'status' => HomeVideo::READY,
            'video_path' => $videoPath,
            'poster_path' => is_file($poster) ? $posterPath : null,
            'width' => $info['width'],
            'height' => $info['height'],
            'duration' => $info['duration'],
            'size_bytes' => (int) filesize($target),
            'error' => null,
        ]);

        // the converted video is all that is kept
        Storage::disk('local')->delete((string) $video->source_path);
        $video->update(['source_path' => null]);
    }

    /**
     * An uploaded image of any format ffmpeg reads becomes a WebP: the longest side at most `image_edge` pixels (never
     * enlarged), quality `image_quality`, turned upright by its camera orientation, the first frame of an animation.
     * Its file path is kept in `video_path` (the CMS shows the image itself as the thumbnail).
     */
    private function convertImage(HomeVideo $video, string $source): void
    {
        $disk = Storage::disk(config('home-videos.disk'));
        $directory = trim((string) config('home-videos.directory'), '/');
        $disk->makeDirectory($directory);
        $path = "{$directory}/{$video->id}-".bin2hex(random_bytes(4)).'.webp';
        $target = $disk->path($path);
        $edge = (int) config('home-videos.image_edge');

        $result = Process::timeout((int) config('home-videos.process_timeout'))->run([
            config('home-videos.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-y',
            ...self::LOCAL_ONLY, '-i', $source, '-frames:v', '1',
            '-vf', "scale=w='if(gt(iw,ih),min({$edge},iw),-2)':h='if(gt(iw,ih),-2,min({$edge},ih))'",
            '-c:v', 'libwebp', '-quality', (string) config('home-videos.image_quality'), '-compression_level', '6',
            '-f', 'webp', $target,
        ]);

        if ($result->failed() || ! is_file($target) || filesize($target) === 0) {
            $disk->delete($path);

            throw new RuntimeException($this->reason($result->errorOutput() ?: $result->output(), 'The image could not be converted.'));
        }

        $size = @getimagesize($target) ?: [0, 0];
        $this->shareWithWebServer([dirname($target) => 0775, $target => 0664]);

        $video->update([
            'status' => HomeVideo::READY,
            'video_path' => $path,
            'poster_path' => null,
            'width' => (int) $size[0],
            'height' => (int) $size[1],
            'duration' => null,
            'size_bytes' => (int) filesize($target),
            'error' => null,
        ]);

        Storage::disk('local')->delete((string) $video->source_path);
        $video->update(['source_path' => null]);
    }

    /**
     * The queue worker and the web server run as different users that share a group: what the worker makes must be
     * group writable, or the CMS (the web server) could not delete or replace the video later.
     *
     * @param  array<string, int>  $modes  path => mode
     */
    private function shareWithWebServer(array $modes): void
    {
        foreach ($modes as $path => $mode) {
            if (file_exists($path)) {
                @chmod($path, $mode);
            }
        }
    }

    private function ensureToolsExist(): void
    {
        foreach (['ffmpeg', 'ffprobe'] as $tool) {
            $result = Process::timeout(10)->run([config("home-videos.{$tool}"), '-version']);

            if ($result->failed()) {
                throw new RuntimeException("{$tool} is not installed on the server, so the video cannot be converted.");
            }
        }
    }

    /**
     * Reads the first video stream: it must exist (the file is a video) and have a size.
     *
     * @return array{width: int, height: int, duration: float}
     */
    private function probe(string $file): array
    {
        $result = Process::timeout(15)->run([
            config('home-videos.ffprobe'), '-v', 'error', ...self::LOCAL_ONLY, '-select_streams', 'v:0',
            '-show_entries', 'stream=width,height,duration:format=duration', '-of', 'json', $file,
        ]);

        $data = $result->successful() ? json_decode($result->output(), true) : null;
        $stream = $data['streams'][0] ?? null;

        if (! is_array($stream) || empty($stream['width']) || empty($stream['height'])) {
            throw new RuntimeException('The file is not a video that can be read.');
        }

        // (a WebM's stream has no duration, "N/A": the container's then tells it)
        $duration = collect([$stream['duration'] ?? null, $data['format']['duration'] ?? null])
            ->first(fn ($value) => is_numeric($value), 0);
        $duration = (float) $duration;

        return ['width' => (int) $stream['width'], 'height' => (int) $stream['height'], 'duration' => round($duration, 2)];
    }

    private function encode(string $source, string $target): void
    {
        $edge = (int) config('home-videos.max_edge');
        // the longest side is at most $edge px, the other follows it, and both stay even
        $scale = "scale=w='if(gt(iw,ih),trunc(min({$edge},iw)/2)*2,-2)':h='if(gt(iw,ih),-2,trunc(min({$edge},ih)/2)*2)',format=yuv420p";

        $result = Process::timeout((int) config('home-videos.process_timeout'))->run([
            config('home-videos.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-y',
            ...self::LOCAL_ONLY, '-i', $source,
            '-t', (string) config('home-videos.max_seconds'),
            '-an', '-sn', '-dn',
            '-vf', $scale,
            '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', (string) config('home-videos.crf'),
            '-deadline', 'realtime', '-cpu-used', '6', '-row-mt', '1',
            '-f', 'webm', $target,
        ]);

        if ($result->failed()) {
            throw new RuntimeException($this->reason($result->errorOutput() ?: $result->output(), 'The video could not be converted.'));
        }
    }

    private function still(string $video, string $poster): void
    {
        // (a failed still is not an error: the CMS then shows no thumbnail)
        Process::timeout(15)->run([
            config('home-videos.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-y',
            ...self::LOCAL_ONLY, '-ss', '0.5', '-i', $video, '-frames:v', '1', '-q:v', '4', $poster,
        ]);
    }

    private function reason(string $output, string $fallback): string
    {
        $lines = array_values(array_filter(array_map('trim', explode("\n", $output))));

        return $lines === [] ? $fallback : mb_substr(end($lines), 0, 300);
    }
}
