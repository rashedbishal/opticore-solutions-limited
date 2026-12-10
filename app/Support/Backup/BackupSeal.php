<?php

namespace App\Support\Backup;

use RuntimeException;
use ZipArchive;

/**
 * Signs a backup zip with this installation's key, so that only a backup it
 * made itself, unchanged, can be restored. A restore runs the file's contents
 * against the databases, so nothing else may get that far.
 */
class BackupSeal
{
    private const MANIFEST = 'manifest.json';

    private const SIGNATURE = 'manifest.sig';

    public function seal(string $path): void
    {
        $zip = new ZipArchive;

        if ($zip->open($path) !== true) {
            throw new RuntimeException('The backup could not be opened to sign it.');
        }

        $manifest = (string) json_encode($this->hashes($zip));
        $zip->addFromString(self::MANIFEST, $manifest);
        $zip->addFromString(self::SIGNATURE, $this->sign($manifest));

        if (! $zip->close()) {
            throw new RuntimeException('The backup could not be signed.');
        }
    }

    public function intact(ZipArchive $zip): bool
    {
        $manifest = $zip->getFromName(self::MANIFEST);
        $signature = $zip->getFromName(self::SIGNATURE);

        if ($manifest === false || $signature === false || ! hash_equals($this->sign($manifest), $signature)) {
            return false;
        }

        // The same entries, with the same contents: nothing added, changed or removed.
        return json_decode($manifest, true) === $this->hashes($zip);
    }

    /**
     * @return array<string, string> entry name => sha256
     */
    private function hashes(ZipArchive $zip): array
    {
        $hashes = [];

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = (string) $zip->getNameIndex($i);

            if ($name === self::MANIFEST || $name === self::SIGNATURE) {
                continue;
            }

            $stream = $zip->getStreamIndex($i);

            if ($stream === false) {
                throw new RuntimeException("Could not read {$name} in the backup.");
            }

            $context = hash_init('sha256');
            hash_update_stream($context, $stream);
            fclose($stream);
            $hashes[$name] = hash_final($context);
        }

        ksort($hashes);

        return $hashes;
    }

    private function sign(string $manifest): string
    {
        return hash_hmac('sha256', $manifest, 'backup|'.config('app.key'));
    }
}
