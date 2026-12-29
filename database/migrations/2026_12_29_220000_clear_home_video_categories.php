<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// The home swarm no longer belongs to categories: free the old links so a category can be deleted again.
return new class extends Migration
{
    public function up(): void
    {
        DB::table('home_videos')->whereNotNull('category_id')->update(['category_id' => null]);
    }

    public function down(): void
    {
        // (the old links are not restored)
    }
};
