<?php

namespace App\Support\Backup;

use App\Support\DatabaseBackupService;
use App\Support\NightlyBackup;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\Process\Process;
use ZipArchive;

/**
 * Puts a signed backup back (ARC-11). A databases backup replaces everything
 * in each database; a files backup writes its files over the current ones and
 * leaves newer files alone.
 */
class RestoreBackup
{
    private const DATABASES = ['client' => 'pgsql', 'admin' => 'admin', 'meal' => 'meal'];

    public function __construct(private readonly BackupSeal $seal, private readonly DatabaseBackupService $databases) {}

    /**
     * @return string what was restored, for the person who asked
     */
    public function restore(string $path): string
    {
        $zip = new ZipArchive;

        if ($zip->open($path) !== true) {
            throw new RuntimeException('That is not a zip file.');
        }

        try {
            if (! $this->seal->intact($zip)) {
                throw new RuntimeException('This is not an unchanged backup made by this site, so it will not be restored.');
            }

            $parts = array_filter(self::DATABASES, fn (string $label): bool => $zip->locateName("{$label}-database.sql") !== false, ARRAY_FILTER_USE_KEY);

            return $parts === [] ? $this->files($zip) : $this->allDatabases($zip, $parts);
        } finally {
            $zip->close();
        }
    }

    /**
     * @param  array<string, string>  $parts  label => connection
     */
    private function allDatabases(ZipArchive $zip, array $parts): string
    {
        $work = storage_path('app/private/db-backups/restore-'.Str::uuid());
        File::makeDirectory($work, 0700, true);

        try {
            // A way back, taken before anything is touched.
            $safety = storage_path('app/private/'.NightlyBackup::FOLDER);
            File::ensureDirectoryExists($safety, 0700);
            File::move($this->databases->createZipArchive(), $safety.'/'.now()->format('Y-m-d_His').'-before-restore-databases.zip');

            $zip->extractTo($work, array_map(fn (string $label): string => "{$label}-database.sql", array_keys($parts)));
            // Left closed afterwards if someone had already closed it.
            $wasDown = app()->isDownForMaintenance();
            $wasDown || Artisan::call('down', ['--retry' => 60]);

            try {
                foreach ($parts as $label => $connection) {
                    DB::purge($connection);
                    $this->load($connection, "{$work}/{$label}-database.sql");
                }

                Cache::flush();
            } finally {
                $wasDown || Artisan::call('up');
            }

            return 'The databases ('.implode(', ', array_keys($parts)).') were restored. The state from just before is saved with the backups.';
        } finally {
            File::deleteDirectory($work);
        }
    }

    /**
     * Replace one database's contents, all or nothing.
     */
    public function load(string $connection, string $sql): void
    {
        $config = config("database.connections.{$connection}");
        $clear = "{$sql}.clear";
        file_put_contents($clear, "DROP SCHEMA public CASCADE;\nCREATE SCHEMA public;\n");

        $process = new Process([
            'psql', '--no-psqlrc', '--quiet', '--set=ON_ERROR_STOP=1', '--single-transaction',
            '--host='.$config['host'], '--port='.$config['port'], '--username='.$config['username'], '--dbname='.$config['database'],
            '--file='.$clear, '--file='.$sql,
        ]);
        $process->setTimeout(900);
        $process->setEnv(['PGPASSWORD' => (string) $config['password']]);
        $process->run();

        if (! $process->isSuccessful()) {
            throw new RuntimeException("Restoring {$connection} failed and that database was left as it was: ".Str::limit($process->getErrorOutput(), 300));
        }
    }

    private function files(ZipArchive $zip): string
    {
        $count = 0;

        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = (string) $zip->getNameIndex($i);

            // Only the two upload folders, and nothing that climbs out of them.
            if (preg_match('#^(private|public)/#', $name) !== 1 || str_contains($name, '..') || str_ends_with($name, '/')) {
                continue;
            }

            $target = storage_path("app/{$name}");
            File::ensureDirectoryExists(dirname($target));
            $stream = $zip->getStreamIndex($i);

            if ($stream === false || file_put_contents($target, $stream) === false) {
                throw new RuntimeException("Could not write {$name}. Check free disk space.");
            }

            fclose($stream);
            $count++;
        }

        return "{$count} files were restored.";
    }
}
