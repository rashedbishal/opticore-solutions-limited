<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            // The animated drawing and brand colour of a service's tile; null means "automatic".
            $table->string('scene', 30)->nullable();
            $table->string('tile_color', 30)->nullable();
        });

        // The five services the scenes were first drawn for keep their own.
        foreach ([
            'graphic-design' => 'design',
            'digital-marketing' => 'marketing',
            'video-editing' => 'video',
            '3d-production' => '3d',
            'web-development' => 'web',
        ] as $slug => $scene) {
            DB::table('categories')->where('slug', $slug)->update(['scene' => $scene]);
        }
    }

    public function down(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            $table->dropColumn(['scene', 'tile_color']);
        });
    }
};
