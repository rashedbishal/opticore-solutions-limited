<?php

use App\Support\Meal\MealDataMover;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Log;

// Meal management moved from its own database into the main one. If the old database is still reachable
// (config('database.legacy_meal'), from the DB_MEAL_* env values), its rows are copied over once. It is only read, never changed.
return new class extends Migration
{
    public function up(): void
    {
        $mover = new MealDataMover;
        $legacy = $mover->legacyConnection();

        if ($legacy === null) {
            return;
        }

        Log::info('Meal data copied from the old meal database.', $mover->copy($legacy));
    }

    public function down(): void
    {
        // (nothing to undo: the old database was never changed)
    }
};
