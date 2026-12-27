<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Intervention\Image\ImageManager;

/**
 * Resizes CMS image uploads down to the largest size they're ever actually
 * rendered at and re-encodes them as WebP, instead of storing whatever
 * resolution/format an admin happened to drag in. SVG (scalable, must never
 * be rasterized) and GIF (animation would collapse to a single frame under
 * GD) are stored as-is.
 */
class ImageUploadOptimizer
{
    private const PASSTHROUGH_MIME_TYPES = [
        'image/svg+xml',
        'image/gif',
    ];

    /**
     * Store an uploaded image, resizing (never upscaling) to fit within
     * $maxDimension on its longest side and converting to WebP.
     */
    public static function store(UploadedFile $file, string $directory, int $maxDimension, string $disk = 'public', int $quality = 82, bool $convertAll = false): string
    {
        $directory = trim($directory, '/');

        if (! $convertAll && self::shouldPassThrough($file)) {
            return $file->store($directory, $disk);
        }

        // With $convertAll every format becomes WebP, SVG and GIF included (a GIF keeps its first frame).
        $image = ImageManager::gd()->read(self::isSvg($file) ? self::rasterizeSvg($file, $maxDimension) : $file->getRealPath());
        $image->scaleDown($maxDimension, $maxDimension);

        $encoded = $image->toWebp($quality);
        $path = $directory.'/'.Str::random(40).'.webp';

        Storage::disk($disk)->put($path, (string) $encoded);

        return $path;
    }

    private static function isSvg(UploadedFile $file): bool
    {
        return ($file->getMimeType() ?? '') === 'image/svg+xml';
    }

    /**
     * GD cannot read SVG, so it is drawn by Imagick (transparent background) and handed on as a PNG.
     *
     * @throws ValidationException when this server has no Imagick with SVG support
     */
    private static function rasterizeSvg(UploadedFile $file, int $maxDimension): string
    {
        if (! extension_loaded('imagick') || ! in_array('SVG', \Imagick::queryFormats('SVG'), true)) {
            throw ValidationException::withMessages(['logo' => 'SVG files cannot be converted on this server (the Imagick extension is missing). Upload a PNG, JPG or WebP instead.']);
        }

        $imagick = new \Imagick;
        $imagick->setBackgroundColor(new \ImagickPixel('transparent'));
        // (drawn large, then shrunk: a small SVG would otherwise come out tiny)
        $imagick->setResolution(300, 300);
        $imagick->readImage($file->getRealPath());
        $imagick->setImageFormat('png');

        $png = $imagick->getImageBlob();
        $imagick->clear();

        return $png;
    }

    private static function shouldPassThrough(UploadedFile $file): bool
    {
        return in_array($file->getMimeType() ?? '', self::PASSTHROUGH_MIME_TYPES, true);
    }
}
