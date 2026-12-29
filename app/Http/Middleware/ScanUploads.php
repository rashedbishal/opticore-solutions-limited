<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Process\Process;

/**
 * Virus scan of every uploaded file (SEC-14), when a scanner is configured.
 * An infected file never reaches the application.
 */
class ScanUploads
{
    public function handle(Request $request, Closure $next): Response
    {
        $scanner = config('security.clamav');

        if (blank($scanner) || $request->allFiles() === []) {
            return $next($request);
        }

        foreach (Arr::flatten($request->allFiles()) as $file) {
            if (! $file instanceof UploadedFile || ! $file->isValid()) {
                continue;
            }

            // --stream sends the file's bytes to the scanner. (--fdpass, which hands over an open file instead, fails with
            // "Not a regular file" inside PHP-FPM's sandbox, and the scanner's own message arrives on stdout, not stderr.)
            $process = new Process([$scanner, '--no-summary', '--stream', $file->getRealPath()]);
            // Up to five minutes: the scanner now reads files up to 500 MB, and a big one takes a while.
            $process->setTimeout(300);
            $process->run();

            // 0 clean, 1 infected, anything else means it could not be checked.
            if ($process->getExitCode() === 1) {
                // Kept apart, never opened, so it can be looked at and then removed (SEC-14).
                $held = $file->storeAs('quarantine', now()->format('Ymd-His').'-'.bin2hex(random_bytes(4)).'.held', 'local');
                Log::warning('An infected upload was refused and quarantined.', ['name' => $file->getClientOriginalName(), 'ip' => $request->ip(), 'held_as' => $held]);

                throw ValidationException::withMessages(['file' => 'This file looks infected and was refused.']);
            }

            if ($process->getExitCode() !== 0) {
                Log::error('The virus scanner failed.', ['exit' => $process->getExitCode(), 'output' => Str::limit(trim($process->getOutput().' '.$process->getErrorOutput()), 300)]);

                throw ValidationException::withMessages(['file' => 'Files cannot be checked right now. Please try again shortly.']);
            }
        }

        return $next($request);
    }
}
