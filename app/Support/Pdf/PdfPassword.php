<?php

namespace App\Support\Pdf;

use Illuminate\Support\Facades\Process;
use RuntimeException;

/**
 * Locks a PDF with a password using qpdf. Off until QPDF_PATH is set.
 */
class PdfPassword
{
    public function available(): bool
    {
        return filled(config('security.qpdf'));
    }

    public function protect(string $from, string $to, string $password): void
    {
        $arguments = tempnam(sys_get_temp_dir(), 'qpdf');

        try {
            // Read from a private file: a password on the command line is visible to other processes.
            file_put_contents($arguments, implode("\n", ['--encrypt', $password, bin2hex(random_bytes(16)), '256', '--', $from, $to]));

            $result = Process::run([(string) config('security.qpdf'), "@{$arguments}"]);

            if ($result->failed() || ! is_file($to)) {
                throw new RuntimeException('The PDF could not be protected: '.$result->errorOutput());
            }
        } finally {
            @unlink($arguments);
        }
    }
}
