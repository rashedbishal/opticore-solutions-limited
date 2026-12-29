<?php

namespace App\Support\Backup;

use Carbon\CarbonImmutable;

/**
 * What the nightly off-site backup last did, as a small JSON file next to the other backup files (not in the cache or the
 * database: a restore flushes the one and replaces the other, and this record must survive both).
 */
final class OffsiteBackupStatus
{
    private const FILE = 'offsite-status.json';

    /**
     * @return array{last_success_at: string|null, last_attempt_at: string|null, last_error: string|null, name: string|null, size: int|null}
     */
    public static function read(): array
    {
        $saved = is_file(self::path()) ? json_decode((string) @file_get_contents(self::path()), true) : null;
        $saved = is_array($saved) ? $saved : [];

        return [
            'last_success_at' => is_string($saved['last_success_at'] ?? null) ? $saved['last_success_at'] : null,
            'last_attempt_at' => is_string($saved['last_attempt_at'] ?? null) ? $saved['last_attempt_at'] : null,
            'last_error' => is_string($saved['last_error'] ?? null) ? $saved['last_error'] : null,
            'name' => is_string($saved['name'] ?? null) ? $saved['name'] : null,
            'size' => is_int($saved['size'] ?? null) ? $saved['size'] : null,
        ];
    }

    public static function succeeded(string $name, int $size): void
    {
        $now = CarbonImmutable::now()->toIso8601String();
        self::write(['last_success_at' => $now, 'last_attempt_at' => $now, 'last_error' => null, 'name' => $name, 'size' => $size]);
    }

    public static function failed(string $reason): void
    {
        self::write(['last_attempt_at' => CarbonImmutable::now()->toIso8601String(), 'last_error' => $reason]);
    }

    /**
     * @param  array<string, mixed>  $changes
     */
    private static function write(array $changes): void
    {
        $temporary = self::path().'.tmp';

        if (@file_put_contents($temporary, (string) json_encode(array_merge(self::read(), $changes), JSON_PRETTY_PRINT)) !== false) {
            RestoreBackup::shareWithGroup($temporary);
            @rename($temporary, self::path());
        }
    }

    private static function path(): string
    {
        return RestoreBackup::folderPath().'/'.self::FILE;
    }
}
