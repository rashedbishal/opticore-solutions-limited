<?php

namespace App\Support\Media;

use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Http\UploadedFile;
use Illuminate\Process\Exceptions\ProcessTimedOutException;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * Converts what an admin uploads for a sub category's thumbnail or gallery, whatever its format: a picture becomes a
 * WebP, a video a WebM with sound. It runs inside a queued job (ConvertPortfolioMedia). ffmpeg is the same tool, and
 * is called the same careful way, as for the home videos (HomeVideoConverter): local files only.
 */
class PortfolioMediaConverter
{
    public const IMAGE = 'image';

    public const VIDEO = 'video';

    private const LOCAL_ONLY = ['-protocol_whitelist', 'file'];

    /**
     * Whether the upload really is a picture or a video (read from its content, not its name); anything else is refused
     * before ffmpeg ever opens it.
     *
     * @throws ValidationException
     */
    public static function kindOf(UploadedFile $file, string $field = 'media', bool $allowSvg = false): string
    {
        $mime = (string) $file->getMimeType();

        if (str_starts_with($mime, 'image/') && ($allowSvg || $mime !== 'image/svg+xml')) {
            if ($file->getSize() > (int) config('portfolio-media.max_image_upload_kb') * 1024) {
                throw ValidationException::withMessages([$field => 'The picture is larger than '.(int) (config('portfolio-media.max_image_upload_kb') / 1024).' MB.']);
            }

            return self::IMAGE;
        }

        if (str_starts_with($mime, 'video/') || in_array($mime, ['application/mp4', 'application/x-matroska', 'application/ogg'], true)) {
            if ($file->getSize() > (int) config('portfolio-media.max_video_upload_kb') * 1024) {
                throw ValidationException::withMessages([$field => 'The video is larger than '.(int) (config('portfolio-media.max_video_upload_kb') / 1024).' MB.']);
            }

            return self::VIDEO;
        }

        throw ValidationException::withMessages([$field => 'Upload a picture (JPG, PNG, WebP, GIF, HEIC, AVIF and similar) or a video (MP4, MOV, WebM and similar). This file is neither.']);
    }

    /** Keeps an upload on the private disk until the job has converted it. */
    public static function keepUpload(UploadedFile $file): string
    {
        return $file->store(trim((string) config('portfolio-media.upload_directory'), '/'), 'local');
    }

    /**
     * @return array{path: string, bytes: int}
     */
    public function image(string $sourcePath, string $directory, int $edge): array
    {
        $this->ensureTools();
        $source = $this->sourceFile($sourcePath);
        [$disk, $path, $target] = $this->target($directory, 'webp');

        $error = $this->ffmpeg([
            config('home-videos.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-y',
            ...self::LOCAL_ONLY, '-i', $source, '-frames:v', '1',
            '-vf', "scale=w='if(gt(iw,ih),min({$edge},iw),-2)':h='if(gt(iw,ih),-2,min({$edge},ih))'",
            '-c:v', 'libwebp', '-quality', (string) config('portfolio-media.image_quality'), '-compression_level', '6',
            '-f', 'webp', $target,
        ], $target, 'The picture could not be converted.');

        // ffmpeg cannot read some pictures (an animated WebP, a phone's HEIC photo): ImageMagick can, and takes the first frame
        if ($error !== null && ! $this->imagick($source, $target, $edge)) {
            $disk->delete($path);

            throw new RuntimeException($error);
        }

        $this->share($target);

        return ['path' => $path, 'bytes' => (int) filesize($target)];
    }

    /** The picture's first frame as a WebP (longest side at most $edge, never enlarged, turned upright), by Imagick. */
    private function imagick(string $source, string $target, int $edge): bool
    {
        if (! extension_loaded('imagick')) {
            return false;
        }

        try {
            $image = new \Imagick;

            // (a logo as SVG: drawn large on a transparent background, then shrunk)
            if (str_ends_with(strtolower($source), '.svg')) {
                $image->setBackgroundColor(new \ImagickPixel('transparent'));
                $image->setResolution(300, 300);
            }

            $image->readImage($source.'[0]');

            $image->autoOrient();

            if ($image->getImageWidth() > $edge || $image->getImageHeight() > $edge) {
                $image->thumbnailImage($edge, $edge, true);
            }

            $image->stripImage();
            $image->setImageFormat('webp');
            $image->setImageCompressionQuality((int) config('portfolio-media.image_quality'));
            $written = $image->writeImage('webp:'.$target);
            $image->clear();

            return $written && is_file($target) && filesize($target) > 0;
        } catch (\ImagickException) {
            @unlink($target);

            return false;
        }
    }

    /**
     * @return array{path: string, bytes: int}
     */
    public function video(string $sourcePath, string $directory = 'portfolios', ?int $edge = null, ?int $seconds = null, bool $audio = true): array
    {
        $this->ensureTools();
        $source = $this->sourceFile($sourcePath);
        $this->probe($source);
        [$disk, $path, $target] = $this->target($directory, 'webm');

        $edge ??= (int) config('portfolio-media.video_edge');
        $seconds ??= (int) config('portfolio-media.video_max_seconds');
        // the longest side is at most $edge px, the other follows it, and both stay even
        $scale = "scale=w='if(gt(iw,ih),trunc(min({$edge},iw)/2)*2,-2)':h='if(gt(iw,ih),-2,trunc(min({$edge},ih)/2)*2)',format=yuv420p";

        $error = $this->ffmpeg([
            config('home-videos.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-y',
            ...self::LOCAL_ONLY, '-i', $source,
            '-t', (string) $seconds,
            '-sn', '-dn', '-vf', $scale,
            '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', (string) config('portfolio-media.video_crf'),
            '-deadline', 'realtime', '-cpu-used', (string) config('portfolio-media.video_cpu_used'), '-row-mt', '1',
            ...($audio ? ['-c:a', 'libopus', '-b:a', '64k'] : ['-an']),
            '-f', 'webm', $target,
        ], $target, 'The video could not be converted. Upload a shorter or smaller one.');

        if ($error !== null) {
            $disk->delete($path);

            throw new RuntimeException($error);
        }

        $this->share($target);

        return ['path' => $path, 'bytes' => (int) filesize($target)];
    }

    /**
     * Runs ffmpeg; null when it wrote a file, else why not. Its own time limit ends it before the queue worker's does,
     * and the half-written file is removed.
     */
    private function ffmpeg(array $command, string $target, string $fallback): ?string
    {
        try {
            $result = Process::timeout((int) config('portfolio-media.process_timeout'))->run($command);
        } catch (ProcessTimedOutException) {
            @unlink($target);

            return 'The conversion took too long. Upload a shorter or smaller file.';
        }

        if ($result->failed() || ! is_file($target) || filesize($target) === 0) {
            @unlink($target);

            return $this->reason($result->errorOutput() ?: $result->output(), $fallback);
        }

        return null;
    }

    private function sourceFile(string $sourcePath): string
    {
        $source = Storage::disk('local')->path($sourcePath);

        if (! is_file($source)) {
            throw new RuntimeException('The uploaded file is no longer on the server. Upload it again.');
        }

        return $source;
    }

    /** @return array{0: Filesystem, 1: string, 2: string} disk, relative path, full path */
    private function target(string $directory, string $extension): array
    {
        $disk = Storage::disk(config('portfolio-media.disk'));
        $directory = trim($directory, '/');
        $disk->makeDirectory($directory);
        $path = $directory.'/'.Str::random(40).'.'.$extension;

        return [$disk, $path, $disk->path($path)];
    }

    /** The queue worker and the web server are two users of one group: the web server must be able to delete the file later. */
    private function share(string $file): void
    {
        @chmod(dirname($file), 0775);
        @chmod($file, 0664);
    }

    private function ensureTools(): void
    {
        foreach (['ffmpeg', 'ffprobe'] as $tool) {
            if (Process::timeout(10)->run([config("home-videos.{$tool}"), '-version'])->failed()) {
                throw new RuntimeException("{$tool} is not installed on the server, so the file cannot be converted.");
            }
        }
    }

    private function probe(string $file): void
    {
        $result = Process::timeout(15)->run([
            config('home-videos.ffprobe'), '-v', 'error', ...self::LOCAL_ONLY, '-select_streams', 'v:0',
            '-show_entries', 'stream=width,height', '-of', 'json', $file,
        ]);

        $stream = $result->successful() ? (json_decode($result->output(), true)['streams'][0] ?? null) : null;

        if (! is_array($stream) || empty($stream['width']) || empty($stream['height'])) {
            throw new RuntimeException('The file is not a video that can be read.');
        }
    }

    private function reason(string $output, string $fallback): string
    {
        $lines = array_values(array_filter(array_map('trim', explode("\n", $output))));

        return $lines === [] ? $fallback : mb_substr(end($lines), 0, 300);
    }
}
