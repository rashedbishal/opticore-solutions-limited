<?php

namespace App\Support\StorageCleanup;

use Illuminate\Support\Facades\DB;

/**
 * Every stored-file path the database mentions anywhere. Rather than a
 * hand-kept list of "which column holds which file" (easy to get wrong),
 * every text/JSON column of every table, on every database the CMS uses,
 * is searched for paths under the given folders. A file is only "unused"
 * when nothing at all mentions it.
 */
class ReferenceIndex
{
    /** Database connections the CMS keeps data in. */
    private const array CONNECTIONS = ['pgsql', 'admin'];

    /** Framework bookkeeping tables that never reference stored files. */
    private const array SKIP_TABLES = [
        'migrations', 'cache', 'cache_locks', 'sessions', 'jobs', 'job_batches', 'failed_jobs',
        'password_reset_tokens', 'personal_access_tokens', 'pulse_entries', 'pulse_aggregates',
        'pulse_values', 'storage_recycle_items',
    ];

    /** Code folders (relative to the app) that may name stored files. */
    private const array CODE_DIRECTORIES = ['app', 'config', 'database/seeders', 'resources/js', 'resources/views', 'routes', 'public/build', 'bootstrap/ssr'];

    /** @var array<string, true> */
    private array $paths = [];

    /**
     * @param  array<int, string>  $folders  top-level folders on disk
     */
    public static function build(array $folders): self
    {
        $index = new self;

        if ($folders !== []) {
            foreach (self::CONNECTIONS as $connection) {
                $index->scanConnection($connection, $folders);
            }

            $index->scanCode($folders);
        }

        return $index;
    }

    public function mentions(string $path): bool
    {
        return isset($this->paths[$path]);
    }

    /**
     * Pictures the website's own code points at directly (not through the
     * database) also count as used.
     *
     * @param  array<int, string>  $folders
     */
    private function scanCode(array $folders): void
    {
        $regex = $this->regex($folders);

        foreach (self::CODE_DIRECTORIES as $directory) {
            $root = base_path($directory);

            if (! is_dir($root)) {
                continue;
            }

            $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS));

            foreach ($files as $file) {
                if (! $file instanceof \SplFileInfo || ! $file->isFile() || $file->getSize() > 5 * 1024 * 1024) {
                    continue;
                }

                if (preg_match('/\.(php|tsx?|jsx?|mjs|css|json|html|md)$/', $file->getFilename()) !== 1) {
                    continue;
                }

                $this->collect((string) file_get_contents($file->getPathname()), $regex);
            }
        }
    }

    /**
     * @param  array<int, string>  $folders
     */
    private function scanConnection(string $connection, array $folders): void
    {
        if (config("database.connections.{$connection}") === null) {
            return;
        }

        // A database that cannot be read must stop the whole search: carrying on would report its files as unused.
        $db = DB::connection($connection);

        if ($db->getDriverName() !== 'pgsql') {
            return;
        }

        $columns = $db->select(
            "select table_name, column_name from information_schema.columns
             where table_schema = current_schema()
               and data_type in ('character varying', 'text', 'json', 'jsonb')",
        );

        $patterns = array_map(fn (string $f): string => '%'.str_replace(['%', '_'], ['\\%', '\\_'], $f).'/%', $folders);
        $placeholders = implode(',', array_fill(0, count($patterns), '?'));
        $regex = $this->regex($folders);

        $tables = [];

        foreach ($columns as $column) {
            if (! in_array((string) $column->table_name, self::SKIP_TABLES, true)) {
                $tables[(string) $column->table_name][] = (string) $column->column_name;
            }
        }

        // One query for each table, not one for each column.
        foreach ($tables as $table => $names) {
            $query = $db->table($table)->select($names);

            foreach ($names as $name) {
                $query->orWhereRaw('"'.str_replace('"', '""', $name)."\"::text like any (array[{$placeholders}])", $patterns);
            }

            foreach ($query->cursor() as $row) {
                foreach ((array) $row as $value) {
                    if ($value !== null) {
                        $this->collect(is_string($value) ? $value : (string) json_encode($value), $regex);
                    }
                }
            }
        }
    }

    private function collect(string $text, string $regex): void
    {
        // JSON stores "a\/b": read it as "a/b".
        $text = str_replace('\\/', '/', $text);

        if (preg_match_all($regex, $text, $matches) > 0) {
            foreach ($matches[1] as $path) {
                $this->paths[rawurldecode($path)] = true;
            }
        }
    }

    /**
     * @param  array<int, string>  $folders
     */
    private function regex(array $folders): string
    {
        $names = implode('|', array_map(fn (string $f): string => preg_quote($f, '#'), $folders));

        return '#(?<![A-Za-z0-9_.-])((?:'.$names.')/[^\s"\'<>()?\#\\\\,]+)#';
    }
}
