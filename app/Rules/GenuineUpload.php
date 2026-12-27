<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\UploadedFile;

/**
 * An upload must really be what its name says: not empty, and its content (not only its extension) must match.
 * `extensions:` alone accepts PHP code renamed to `x.png`; this reads the file's own signature. Used together with
 * the `extensions:` and `max:` rules of each upload area (config/uploads.php).
 */
class GenuineUpload implements ValidationRule
{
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

        $expected = self::EXPECTED[strtolower($value->getClientOriginalExtension())] ?? null;

        if ($expected !== null && ! in_array($mime, $expected, true)) {
            $fail('The file is not really a .'.strtolower($value->getClientOriginalExtension()).' file.');
        }
    }
}
