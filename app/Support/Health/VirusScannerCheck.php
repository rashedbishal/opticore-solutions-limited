<?php

namespace App\Support\Health;

use Spatie\Health\Checks\Check;
use Spatie\Health\Checks\Result;

/**
 * Whether uploads are being virus scanned (SEC-14): in production a scanner must be set up.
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

        return is_executable((string) $path) ? $result->ok() : $result->failed("The virus scanner at {$path} cannot be run.");
    }
}
