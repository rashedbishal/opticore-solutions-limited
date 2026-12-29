<?php

namespace App\Support\Backup;

use App\Support\DatabaseBackupService;
use App\Support\Meal\MealDataMover;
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
    private const DATABASES = ['client' => 'pgsql', 'admin' => 'admin'];

    /** Where backup zips are kept (the folder keeps its old name so zips already there still show). */
    public const FOLDER = 'nightly-backups';

    /** Backups made before meal management moved into the main database also hold a dump of the old meal database. */
    private const LEGACY_MEAL = 'meal-database.sql';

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

            $legacyMeal = $zip->locateName(self::LEGACY_MEAL) !== false;

            return $parts === [] ? $this->files($zip) : $this->allDatabases($zip, $parts, $legacyMeal);
        } finally {
            $zip->close();
        }
    }

    /**
     * @param  array<string, string>  $parts  label => connection
     */
    private function allDatabases(ZipArchive $zip, array $parts, bool $legacyMeal): string
    {
        $work = storage_path('app/private/db-backups/restore-'.Str::uuid());
        File::makeDirectory($work, 0700, true);

        try {
            // A way back, taken before anything is touched.
            $safety = storage_path('app/private/'.RestoreBackup::FOLDER);
            File::ensureDirectoryExists($safety, 0700);
            File::move($this->databases->createZipArchive(), $safety.'/'.now()->format('Y-m-d_His').'-before-restore-databases.zip');

            $zip->extractTo($work, [...array_map(fn (string $label): string => "{$label}-database.sql", array_keys($parts)), ...($legacyMeal ? [self::LEGACY_MEAL] : [])]);
            // Left closed afterwards if someone had already closed it.
            $wasDown = app()->isDownForMaintenance();
            $wasDown || Artisan::call('down', ['--retry' => 60]);

            $done = [];

            try {
                foreach ($parts as $label => $connection) {
                    DB::purge($connection);

                    try {
                        $this->load($connection, "{$work}/{$label}-database.sql");
                    } catch (RuntimeException $e) {
                        // Each database is all or nothing, but one before this may already be back.
                        throw $done === [] ? $e : new RuntimeException($e->getMessage().' Already restored: '.implode(', ', $done).'. Restore the "before-restore" backup to put it back.', previous: $e);
                    }

                    $done[] = $label;
                }

                if ($legacyMeal) {
                    $this->loadLegacyMeal("{$work}/".self::LEGACY_MEAL);
                }
            } finally {
                // also after a half-done restore: nothing cached may describe the old data
                rescue(fn () => Cache::flush());
                $wasDown || Artisan::call('up');
            }

            return 'The databases ('.implode(', ', array_keys($parts)).($legacyMeal ? ', meal management' : '').') were restored. The state from just before is saved with the backups.';
        } finally {
            File::deleteDirectory($work);
        }
    }

    /**
     * An old backup's meal database: it is loaded into a throw-away database (needs permission to create one) and its rows are
     * copied into the main database's meal tables, which are made first because the restored main database may not have them yet.
     */
    private function loadLegacyMeal(string $sql): void
    {
        $live = config('database.connections.pgsql');
        $scratch = 'restore_meal_'.Str::lower(Str::random(6));
        $name = "restore_{$scratch}";
        $tool = function (string $binary, bool $strict) use ($live, $scratch): void {
            $process = new Process([$binary, '--host='.$live['host'], '--port='.$live['port'], '--username='.$live['username'], $scratch]);
            $process->setEnv(['PGPASSWORD' => (string) $live['password']]);
            $process->setTimeout(120);
            $process->run();

            if ($strict && ! $process->isSuccessful()) {
                throw new RuntimeException("{$binary} failed while restoring the old meal data: ".Str::limit($process->getErrorOutput(), 200));
            }
        };

        DB::purge('pgsql');
        Artisan::call('migrate', ['--force' => true]);

        $tool('createdb', true);

        try {
            config(["database.connections.{$name}" => ['database' => $scratch] + $live]);
            $this->load($name, $sql);
            (new MealDataMover)->copy($name, replace: true);
        } finally {
            DB::purge($name);
            $tool('dropdb', false);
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
