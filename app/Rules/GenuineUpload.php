<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\UploadedFile;

/**
 * An upload must really be what its name says: not empty, and its content (not only its extension) must match.
 * `extensions:` alone accepts PHP code renamed to `x.png`; this reads the file's own signature. Used together with
 * the `extensions:` and `max:` rules of each upload area (config/uploads.php).
 *
 * The mime check alone only reads the first few bytes, so a real JPEG header followed by appended PHP source
 * still "looks like" a jpg. For the raster image extensions, `getimagesize()` is asked to actually decode the
 * file, which a header alone cannot fake.
 */
class GenuineUpload implements ValidationRule
{
    /** Extensions `getimagesize()` can decode, and the IMAGETYPE constant each must come back as. */
    private const RASTER_IMAGE_TYPES = [
        'jpg' => [IMAGETYPE_JPEG],
        'jpeg' => [IMAGETYPE_JPEG],
        'png' => [IMAGETYPE_PNG],
        'gif' => [IMAGETYPE_GIF],
        'webp' => [IMAGETYPE_WEBP],
    ];

    /** What the content may be for the extensions that have a known signature. */
    private const EXPECTED = [
        'pdf' => ['application/pdf'],
        'jpg' => ['image/jpeg'],
        'jpeg' => ['image/jpeg'],
        'png' => ['image/png'],
        'gif' => ['image/gif'],
        'webp' => ['image/webp'],
        'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'],
        'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream'],
        'pptx' => ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/zip', 'application/octet-stream'],
        'doc' => ['application/msword', 'application/x-ole-storage', 'application/CDFV2', 'application/octet-stream'],
        'xls' => ['application/vnd.ms-excel', 'application/x-ole-storage', 'application/CDFV2', 'application/octet-stream'],
        'ppt' => ['application/vnd.ms-powerpoint', 'application/x-ole-storage', 'application/CDFV2', 'application/octet-stream'],
        'txt' => ['text/plain'],
        'csv' => ['text/plain', 'text/csv', 'application/csv'],
        'zip' => ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
    ];

    /** Content that is never accepted, whatever the file is called. */
    private const NEVER = ['text/x-php', 'application/x-httpd-php', 'text/html', 'application/xhtml+xml', 'text/x-shellscript', 'application/x-sh', 'application/x-dosexec', 'application/x-executable', 'application/x-msdownload', 'application/javascript', 'text/javascript'];

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! $value instanceof UploadedFile) {
            return;
        }

        if ($value->getSize() === 0) {
            $fail('The file is empty.');

            return;
        }

        $mime = (string) $value->getMimeType();

        if (in_array($mime, self::NEVER, true)) {
            $fail('That kind of file is not accepted.');

            return;
        }

        $extension = strtolower($value->getClientOriginalExtension());
        $expected = self::EXPECTED[$extension] ?? null;

        if ($expected !== null && ! in_array($mime, $expected, true)) {
            $fail('The file is not really a .'.$extension.' file.');

            return;
        }

        $imageTypes = self::RASTER_IMAGE_TYPES[$extension] ?? null;

        if ($imageTypes !== null) {
            $decoded = @getimagesize($value->getRealPath());

            if ($decoded === false || ! in_array($decoded[2], $imageTypes, true)) {
                $fail('The file is not really a .'.$extension.' file.');
            }
        }
    }
}
