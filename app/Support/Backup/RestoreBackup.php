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
use Throwable;
use ZipArchive;

/**
 * Puts a signed backup back (ARC-11). A databases backup replaces everything
 * in each database; a files backup writes its files over the current ones and
 * leaves newer files alone.
 */
class RestoreBackup
{
    private const DATABASES = ['client' => 'pgsql', 'admin' => 'admin'];

    /**
     * Where backup zips are kept: the ones the screen lists, and the safety copy taken before a restore. A folder the web server
     * itself creates and can always write to (the older 'nightly-backups' one was made by hand on the server and the web server could not open it).
     */
    public const FOLDER = 'backups';

    /** Backups made before meal management moved into the main database also hold a dump of the old meal database. */
    private const LEGACY_MEAL = 'meal-database.sql';

    /** How long loading one database may take, in seconds (null: as long as it takes). */
    private ?int $loadSeconds = 900;

    /** Where the data as it was before this restore was saved, for the messages. */
    private string $safetyWhere = 'the backups saved with this site';

    public function __construct(private readonly BackupSeal $seal, private readonly DatabaseBackupService $databases) {}

    /**
     * For `backup:restore` in a terminal, which is the way to restore a backup too large for the screen: nothing in a terminal cuts a
     * long job off, so neither loading a database nor taking the safety copy of the current data has a time limit there.
     */
    public function forTheCommandLine(): static
    {
        $this->loadSeconds = null;
        $this->databases->withoutTimeLimit();

        return $this;
    }

    /**
     * The backups folder, made if it is not there. Group-writable, so the web server and the person who runs
     * `backup:restore` in a terminal (the same group) can both use it; the zips hold every password hash, so not open to anyone else.
     */
    public static function folderPath(): string
    {
        $folder = storage_path('app/private/'.self::FOLDER);

        if (! is_dir($folder)) {
            @mkdir($folder, 0770, true);
        }

        // 2770, not 0770: the leading 2 makes every file made in here belong to the folder's group. The web server and the
        // queue worker are two users of one group, and each must be able to read what the other wrote (the status file,
        // the locks, an uploaded zip). A plain chmod 0770 would wipe that bit the parent folder passes down.
        // (a mode only its owner may change: whoever owns it fixes it the first time they come by)
        if ((@fileperms($folder) & 07777) !== 02770) {
            @chmod($folder, 02770);
        }

        return $folder;
    }

    /**
     * Makes a file in the backups folder usable by the folder's whole group, whichever of them made it.
     */
    public static function shareWithGroup(string $path): void
    {
        @chmod($path, 0660);

        $group = @filegroup(self::folderPath());

        if ($group !== false && @filegroup($path) !== $group) {
            @chgrp($path, $group);
        }
    }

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
        $safety = null;
        $changed = false;

        try {
            $wanted = [...array_map(fn (string $label): string => "{$label}-database.sql", array_keys($parts)), ...($legacyMeal ? [self::LEGACY_MEAL] : [])];

            if ($zip->extractTo($work, $wanted) !== true) {
                throw new RuntimeException('The backup could not be unpacked (is the disk full?). Nothing was changed.');
            }

            // What reached the disk is what was signed: a cut-off file (disk full) or a changed one is refused before anything is touched.
            $signed = $this->seal->signedHashes($zip);

            foreach ($wanted as $name) {
                if (! is_file("{$work}/{$name}") || ! hash_equals((string) ($signed[$name] ?? ''), hash_file('sha256', "{$work}/{$name}") ?: '')) {
                    throw new RuntimeException("The unpacked {$name} does not match the backup's signature (is the disk full?). Nothing was changed.");
                }
            }

            // A dress rehearsal on temporary copies: if this backup cannot be brought up to date with the running code, find out now,
            // while the site is open and nothing real has been touched.
            $this->rehearse($work, $parts);

            // A way back, taken before anything is touched.
            $safety = $this->keepSafetyCopy();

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
                        throw $done === [] ? $e : new RuntimeException($e->getMessage().' Already restored: '.implode(', ', $done).'. To put it back, restore the safety copy from '.$this->safetyWhere.'.', previous: $e);
                    }

                    $done[] = $label;
                    $changed = true;
                }

                // An older backup lacks what later deploys added: bring it up to the code that is running (once, before the meal copy needs its tables).
                $this->migrate($done);

                if ($legacyMeal) {
                    $this->loadLegacyMeal("{$work}/".self::LEGACY_MEAL);
                }
            } finally {
                // also after a half-done restore: nothing cached may describe the old data
                rescue(fn () => Cache::flush());
                $wasDown || Artisan::call('up');
            }

            return 'The databases ('.implode(', ', array_keys($parts)).($legacyMeal ? ', meal management' : '').') were restored and brought up to date. The state from just before is saved in '.$this->safetyWhere.'.';
        } catch (Throwable $e) {
            // Nothing was replaced yet: a local safety copy (a full dump) must not be left lying around. Once something was, it is the way back.
            if (! $changed && $safety !== null) {
                File::delete($safety);
            }

            throw $e instanceof RuntimeException ? $e : new RuntimeException('The restore stopped: '.Str::limit($e->getMessage(), 200).($changed ? '' : ' Nothing was changed.'), previous: $e);
        } finally {
            File::deleteDirectory($work);
        }
    }

    /**
     * @return string|null the path of the zip that holds the data as it is now (null: it was saved off the server, see $safetyWhere)
     */
    private function keepSafetyCopy(): ?string
    {
        $made = $this->databases->createZipArchive();

        // With an off-site place set up, the copy goes straight there and nothing stays on this server.
        if (OffsiteStore::configured()) {
            $name = 'before-restore-'.now()->format('Y-m-d_His').'.zip';

            try {
                OffsiteStore::put($made, $name);
            } catch (Throwable $e) {
                throw new RuntimeException('The safety copy of the current data could not be saved off the server ('.$e->getMessage().'), so nothing was changed.', previous: $e);
            } finally {
                File::delete($made);
            }

            $this->safetyWhere = "Google Drive, as {$name}";

            return null;
        }

        $target = self::folderPath().'/'.now()->format('Y-m-d_His').'-before-restore-databases.zip';

        try {
            if (! File::move($made, $target)) {
                throw new RuntimeException('could not move it');
            }
        } catch (Throwable $e) {
            File::delete($made);

            throw new RuntimeException('The safety copy of the current data could not be kept in the backups folder, so nothing was changed. Check that the folder is writable.', previous: $e);
        }

        return $target;
    }

    /**
     * Loads the backup into temporary databases and brings those up to date with the code that is running, touching nothing real.
     * An old backup may not fit today's code; this finds that out while the site is still open and unchanged. (Only a backup that
     * holds both databases can be tried this way: updating one alone would reach into the other one, which is the live one.)
     *
     * @param  array<string, string>  $parts  label => connection
     */
    private function rehearse(string $work, array $parts): void
    {
        if (array_keys($parts) !== array_keys(self::DATABASES)) {
            return;
        }

        $tag = Str::lower(Str::random(6));
        $scratch = [];
        $original = [];

        foreach ($parts as $label => $connection) {
            $original[$connection] = config("database.connections.{$connection}.database");
            $scratch[$connection] = "restore_check_{$label}_{$tag}";
        }

        try {
            foreach ($parts as $label => $connection) {
                $this->scratchDatabase('createdb', $connection, $scratch[$connection], true);
            }

            foreach ($parts as $label => $connection) {
                // Loaded under a connection of its own, so the real ones stay as they are while the load runs.
                $name = "rehearsal_{$connection}";
                config(["database.connections.{$name}" => ['database' => $scratch[$connection]] + config("database.connections.{$connection}")]);

                try {
                    $this->load($name, "{$work}/{$label}-database.sql");
                } finally {
                    DB::purge($name);
                }
            }

            // The code's own connections are aimed at the temporary copies for the length of the update, then aimed back.
            foreach ($scratch as $connection => $database) {
                config(["database.connections.{$connection}.database" => $database]);
                DB::purge($connection);
            }

            try {
                $code = Artisan::call('migrate', ['--force' => true]);
                $failure = $code === 0 ? null : Str::limit(trim(Artisan::output()), 200);
            } catch (Throwable $e) {
                $failure = Str::limit($e->getMessage(), 200);
            }
        } catch (RuntimeException $e) {
            $failure = $e->getMessage();
        } finally {
            foreach ($original as $connection => $database) {
                config(["database.connections.{$connection}.database" => $database]);
                DB::purge($connection);
            }

            foreach ($scratch as $connection => $database) {
                $this->scratchDatabase('dropdb', $connection, $database, false);
            }
        }

        if (($failure ?? null) !== null) {
            throw new RuntimeException('This backup cannot be brought up to date with the current version of the site, so it was not restored. Nothing was changed. The reason: '.$failure);
        }
    }

    private function scratchDatabase(string $binary, string $connection, string $name, bool $strict): void
    {
        $live = config("database.connections.{$connection}");
        $process = new Process([$binary, '--host='.$live['host'], '--port='.$live['port'], '--username='.$live['username'], $name]);
        $process->setEnv(['PGPASSWORD' => (string) $live['password']]);
        $process->setTimeout(120);
        $process->run();

        if ($strict && ! $process->isSuccessful()) {
            throw new RuntimeException("{$binary} failed while preparing a trial restore: ".Str::limit($process->getErrorOutput(), 200));
        }
    }

    /**
     * @param  array<int, string>  $done  the databases already put back, for the message
     */
    private function migrate(array $done): void
    {
        DB::purge('pgsql');
        DB::purge('admin');

        try {
            $code = Artisan::call('migrate', ['--force' => true]);
            $failure = $code === 0 ? null : Str::limit(trim(Artisan::output()), 200);
        } catch (Throwable $e) {
            $failure = Str::limit($e->getMessage(), 200);
        }

        if ($failure !== null) {
            throw new RuntimeException('The databases ('.implode(', ', $done).') were restored, but bringing them up to date failed: '.$failure.' Run "php artisan migrate --force" on the server. The state from just before is saved in '.$this->safetyWhere.'.');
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
        $process->setTimeout($this->loadSeconds);
        // (without the notices: emptying the schema first prints "drop cascades to 65 other objects", which buries the real error)
        $process->setEnv(['PGPASSWORD' => (string) $config['password'], 'PGOPTIONS' => '-c client_min_messages=warning']);
        $process->run();

        if (! $process->isSuccessful()) {
            throw new RuntimeException("Restoring {$connection} failed and that database was left as it was: ".self::plainReason($process->getErrorOutput()));
        }
    }

    /**
     * What psql complained about, for the person looking at the screen: the error lines only, and not the server's folders.
     */
    public static function plainReason(string $stderr): string
    {
        $lines = array_values(array_filter(array_map('trim', explode("\n", $stderr)), fn (string $line): bool => $line !== ''));
        $errors = array_values(array_filter($lines, fn (string $line): bool => str_contains($line, 'ERROR:')));
        // psql starts each line with the path of the file it was reading ("psql:/some/folder/x.sql:12: ERROR: ..."): keep the line number only
        $text = preg_replace('#psql:.+?:(\d+):#', 'line $1:', implode(' ', $errors !== [] ? $errors : $lines));

        return Str::limit(trim((string) $text), 300);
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
