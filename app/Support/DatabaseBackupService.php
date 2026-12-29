<?php

namespace App\Support;

use App\Support\Backup\BackupSeal;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\Process\Process;
use ZipArchive;

/**
 * Dumps both Postgres databases (client/pgsql and admin; meal management lives in the client one) via the
 * native `pg_dump` binary — not a hand-rolled table-by-table export — so a
 * future migration adding/removing tables in any of them needs no changes
 * here; pg_dump always captures whatever schema exists at dump time. Plain
 * SQL format (not pg_dump's custom -Fc format) so the result is restorable
 * with nothing more than `psql -d dbname < file.sql`, no pg_restore needed.
 */
class DatabaseBackupService
{
    /**
     * Connection name => label used for both the per-database .sql filename
     * inside the zip and in error messages.
     *
     * @var array<string, string>
     */
    private const CONNECTIONS = [
        'pgsql' => 'client',
        'admin' => 'admin',
    ];

    /** How long pg_dump may take for one database, in seconds (null: as long as it takes). */
    private ?int $dumpSeconds = 240;

    /**
     * For a restore run in a terminal: nothing there cuts a long job off, and the safety copy taken before it must not be
     * the thing that stops a very large database from being restored.
     */
    public function withoutTimeLimit(): static
    {
        $this->dumpSeconds = null;

        return $this;
    }

    /**
     * @return string absolute path to the generated zip archive — caller is
     *                responsible for deleting it once sent
     */
    public function createZipArchive(): string
    {
        $workDir = storage_path('app/private/db-backups/'.Str::uuid());
        File::makeDirectory($workDir, 0700, true);

        try {
            $sqlFiles = [];

            foreach (self::CONNECTIONS as $connectionName => $label) {
                $sqlFiles[$label] = $this->dumpConnection($connectionName, $label, $workDir);
            }

            return $this->zip($sqlFiles);
        } finally {
            // The zip already has everything it needs by this point —
            // always clean up the raw .sql files, success or failure, so a
            // failed backup doesn't leave a partial dump sitting on disk.
            File::deleteDirectory($workDir);
        }
    }

    private function dumpConnection(string $connectionName, string $label, string $workDir): string
    {
        $config = config("database.connections.{$connectionName}");
        $sqlPath = "{$workDir}/{$label}-database.sql";

        $process = new Process([
            'pg_dump',
            '--host='.$config['host'],
            '--port='.$config['port'],
            '--username='.$config['username'],
            // Portability: the account restoring this backup later (on
            // this server or a fresh one) won't necessarily be the same
            // Postgres role that owns these tables today — objects/grants
            // tied to that exact role name would otherwise fail to restore.
            '--no-owner',
            '--no-privileges',
            '--format=plain',
            '--file='.$sqlPath,
            $config['database'],
        ]);
        // pg_dump's own timeout, independent of the 5-minute ceiling set on
        // the whole request in the controller — each individual database
        // gets its own budget rather than sharing one across all three.
        $process->setTimeout($this->dumpSeconds);
        // Password via env, never argv — argv is visible to any other
        // process on the box via `ps aux`, env vars of another process
        // are not.
        $process->setEnv(['PGPASSWORD' => (string) $config['password']]);
        $process->run();

        if (! $process->isSuccessful()) {
            throw new RuntimeException("Failed to back up the {$label} database: ".$process->getErrorOutput());
        }

        return $sqlPath;
    }

    /**
     * @param  array<string, string>  $sqlFiles  label => absolute path
     */
    private function zip(array $sqlFiles): string
    {
        // (the random part keeps two downloads in the same second apart)
        $zipPath = storage_path('app/private/db-backups/opticore-backup-'.now()->format('Y-m-d_His').'-'.Str::lower(Str::random(6)).'.zip');

        $zip = new ZipArchive;

        if ($zip->open($zipPath, ZipArchive::CREATE) !== true) {
            throw new RuntimeException('Failed to create the backup zip archive.');
        }

        foreach ($sqlFiles as $label => $path) {
            $zip->addFile($path, "{$label}-database.sql");
        }

        try {
            // (close() is where a full disk shows up)
            if (! $zip->close()) {
                throw new RuntimeException('The backup archive could not be written. Check free disk space.');
            }

            app(BackupSeal::class)->seal($zipPath);
        } catch (RuntimeException $e) {
            File::delete($zipPath);

            throw $e;
        }

        return $zipPath;
    }
}
