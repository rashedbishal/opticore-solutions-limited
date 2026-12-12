<?php

namespace App\Support\Backup;

use App\Support\NightlyBackup;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\Process\Process;
use ZipArchive;

/**
 * Proves the latest databases backup can really be restored, without touching
 * live data: each dump is loaded into a throw-away database, checked, and the
 * database is dropped again (ARC-11, NFR-03). Needs permission to create databases.
 */
class RehearseRestore
{
    private const DATABASES = ['client' => 'pgsql', 'admin' => 'admin', 'meal' => 'meal'];

    public function __construct(private readonly BackupSeal $seal, private readonly RestoreBackup $restore) {}

    /**
     * @return array<string, string> what was checked, one line for each database
     */
    public function run(): array
    {
        $latest = collect(File::glob(storage_path('app/private/'.NightlyBackup::FOLDER.'/*-databases.zip')))->sort()->last();

        if ($latest === null) {
            throw new RuntimeException('There is no databases backup to rehearse with.');
        }

        $zip = new ZipArchive;

        if ($zip->open($latest) !== true || ! $this->seal->intact($zip)) {
            throw new RuntimeException('The latest backup is damaged or was changed: '.basename($latest));
        }

        $work = storage_path('app/private/db-backups/rehearse-'.Str::uuid());
        File::makeDirectory($work, 0700, true);
        $report = [];

        try {
            $zip->extractTo($work);

            foreach (self::DATABASES as $label => $connection) {
                $report[$label] = $this->one($label, $connection, "{$work}/{$label}-database.sql");
            }
        } finally {
            $zip->close();
            File::deleteDirectory($work);
        }

        return $report;
    }

    private function one(string $label, string $connection, string $sql): string
    {
        $live = config("database.connections.{$connection}");
        $scratch = 'rehearse_'.$label.'_'.Str::lower(Str::random(6));
        $name = "rehearse_{$scratch}";

        $this->tool('createdb', $live, $scratch);

        try {
            config(["database.connections.{$name}" => ['database' => $scratch] + $live]);
            $this->restore->load($name, $sql);

            $expected = (int) DB::connection($connection)->selectOne("select count(*) as n from information_schema.tables where table_schema = 'public'")->n;
            $found = (int) DB::connection($name)->selectOne("select count(*) as n from information_schema.tables where table_schema = 'public'")->n;

            if ($found === 0 || $found < $expected - 2) {
                throw new RuntimeException("The {$label} backup restored {$found} tables, but the live database has {$expected}.");
            }

            return "restored {$found} tables";
        } finally {
            DB::purge($name);
            $this->tool('dropdb', $live, $scratch, false);
        }
    }

    /**
     * @param  array<string, mixed>  $config
     */
    private function tool(string $binary, array $config, string $database, bool $strict = true): void
    {
        $process = new Process([$binary, '--host='.$config['host'], '--port='.$config['port'], '--username='.$config['username'], $database]);
        $process->setEnv(['PGPASSWORD' => (string) $config['password']]);
        $process->setTimeout(120);
        $process->run();

        if ($strict && ! $process->isSuccessful()) {
            throw new RuntimeException("{$binary} failed: ".Str::limit($process->getErrorOutput(), 200));
        }
    }
}
