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

        // A zip may hold two entries of one name. The hashes below are keyed by name (the last one wins) while a restore reads the
        // first, so a forged copy placed before the real one would pass. Such a zip is never one this site made.
        if (! $this->namesAreSafe($zip)) {
            return false;
        }

        // The same entries, with the same contents: nothing added, changed or removed.
        return json_decode($manifest, true) === $this->hashes($zip);
    }

    /**
     * What the signature vouches for: entry name => sha256 (only after intact() said yes).
     *
     * @return array<string, string>
     */
    public function signedHashes(ZipArchive $zip): array
    {
        $decoded = json_decode((string) $zip->getFromName(self::MANIFEST), true);

        return is_array($decoded) ? $decoded : [];
    }

    private function namesAreSafe(ZipArchive $zip): bool
    {
        $seen = [];

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = (string) $zip->getNameIndex($i);

            if (isset($seen[$name]) || str_contains($name, '..') || str_starts_with($name, '/') || str_contains($name, '\\') || str_contains($name, "\0")) {
                return false;
            }

            $seen[$name] = true;
        }

        return true;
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
