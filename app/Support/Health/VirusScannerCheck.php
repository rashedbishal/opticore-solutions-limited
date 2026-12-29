<?php

namespace App\Support\Health;

use Spatie\Health\Checks\Check;
use Spatie\Health\Checks\Result;
use Symfony\Component\Process\Process;
use Throwable;

/**
 * Whether uploads are being virus scanned (SEC-14): in production a scanner must be set up, and its service must answer.
 * A scanner program with a stopped service is as bad as none: every upload is then refused as "cannot be checked".
 */
class VirusScannerCheck extends Check
{
    public function run(): Result
    {
        $path = config('security.clamav');
        $result = Result::make();

        if (blank($path)) {
            return app()->isProduction() ? $result->failed('No virus scanner is set up, so uploads are not being checked.') : $result->warning('No virus scanner is set up.');
        }

        if (! is_executable((string) $path)) {
            return $result->failed("The virus scanner at {$path} cannot be run.");
        }

        return $this->answers((string) $path)
            ? $result->ok()
            : $result->failed('The virus scanner program is there, but its service is not answering, so uploads are being refused. Restart it with: sudo systemctl restart clamav-daemon');
    }

    /** clamdscan's own ping: it prints PONG and exits 0 when the daemon answers. (Never --fdpass: it fails inside PHP-FPM.) */
    private function answers(string $scanner): bool
    {
        try {
            $process = new Process([$scanner, '--ping', '1']);
            $process->setTimeout(5);
            $process->run();

            return $process->isSuccessful();
        } catch (Throwable) {
            // could not start, or took longer than the timeout: the service is not answering
            return false;
        }
    }
}
