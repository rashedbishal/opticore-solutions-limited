<?php

namespace App\Support\Meal;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Throwable;

/**
 * Meal management used to live in its own database. It now lives in the main one, and this copies what the old database
 * held into the main database's meal_* tables (and its change history into audit_logs). It only ever READS the old
 * database, and it never copies over rows that are already there unless told to (a restore of an old backup).
 */
class MealDataMover
{
    /** @var list<string> */
    public const TABLES = ['meal_settings', 'meal_items', 'meal_holidays', 'meal_cancellations', 'meal_selections'];

    private const LEGACY = 'legacy_meal';

    /**
     * Open the old meal database from `database.legacy_meal` (read only, kept just for this move).
     *
     * @return string|null the connection name, or null when it is not configured or cannot be reached
     */
    public function legacyConnection(): ?string
    {
        $config = config('database.legacy_meal');

        if (! is_array($config) || blank($config['database'] ?? null)) {
            return null;
        }

        config(['database.connections.'.self::LEGACY => $config + ['driver' => 'pgsql']]);
        DB::purge(self::LEGACY);

        try {
            DB::connection(self::LEGACY)->getPdo();

            return self::LEGACY;
        } catch (Throwable $e) {
            Log::warning('The old meal database could not be reached, so nothing was copied from it: '.$e->getMessage());

            return null;
        }
    }

    /**
     * @param  string  $from  a connection holding the old meal tables
     * @param  bool  $replace  empty the meal tables first (restoring a backup); otherwise tables that already have rows are left alone
     * @return array<string, int> rows copied, by table
     */
    public function copy(string $from, bool $replace = false): array
    {
        $copied = [];

        DB::transaction(function () use ($from, $replace, &$copied): void {
            foreach (self::TABLES as $table) {
                $copied[$table] = 0;

                if (! Schema::connection($from)->hasTable($table) || ! Schema::hasTable($table)) {
                    continue;
                }

                if ($replace) {
                    DB::table($table)->delete();
                } elseif (DB::table($table)->exists()) {
                    continue;
                }

                DB::connection($from)->table($table)->orderBy('id')->chunk(500, function ($rows) use ($table, &$copied): void {
                    DB::table($table)->insert($rows->map(fn ($row): array => (array) $row)->all());
                    $copied[$table] += $rows->count();
                });

                // (the rows keep their ids, so the next new row must continue after them)
                DB::statement("select setval(pg_get_serial_sequence('{$table}', 'id'), coalesce((select max(id) from {$table}), 1), (select count(*) > 0 from {$table}))");
            }

            // its change history joins the main one (ids are unique, so a second run changes nothing)
            $copied['audit_logs'] = 0;

            if (Schema::connection($from)->hasTable('audit_logs')) {
                DB::connection($from)->table('audit_logs')->orderBy('id')->chunk(500, function ($rows) use (&$copied): void {
                    $copied['audit_logs'] += DB::table('audit_logs')->insertOrIgnore($rows->map(fn ($row): array => (array) $row)->all());
                });
            }
        });

        return $copied;
    }
}
