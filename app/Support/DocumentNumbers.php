<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use LogicException;

/**
 * Numbers documents in a fixed format, `<PREFIX>-<year>-<5 digits>` (Tier 1
 * ARC-14 B). The `reference` column is unique, so two requests racing for the
 * same number cannot both get it: the loser tries the next one.
 */
class DocumentNumbers
{
    /**
     * @param  class-string<Model>  $model  Uses the `reference` column; must apply no global scopes.
     * @param  array<string, mixed>  $attributes
     */
    public static function create(string $model, string $prefix, array $attributes): Model
    {
        $year = now()->year;
        $table = (new $model)->getTable();

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $taken = $model::withoutGlobalScopes()->where('reference', 'like', "{$prefix}-{$year}-%")->count();
            $reference = sprintf('%s-%d-%05d', $prefix, $year, $taken + 1 + $attempt);

            try {
                // A savepoint, so a lost race does not abort an outer transaction.
                return DB::transaction(fn () => $model::withoutGlobalScopes()->create($attributes + ['reference' => $reference]));
            } catch (QueryException $e) {
                if ($attempt === 4 || ! str_contains($e->getMessage(), "{$table}_reference_unique")) {
                    throw $e;
                }
            }
        }

        throw new LogicException("Could not create a number for {$prefix}.");
    }
}
