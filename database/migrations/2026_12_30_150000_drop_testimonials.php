<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\PermissionRegistrar;

// Testimonials (CMS: Website > Testimonials) and the Clients Success section they fed are removed (the project lead's
// order, 2026-12-30). The table and its rows are dropped for good, and so is the "testimonials" permission, which
// leaves every role and person that held it (the package's tables cascade). Its picture folder is deleted from disk too.
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('testimonials');

        // (any testimonial photos still on disk from before the photo was removed in December: nothing is left behind)
        Storage::disk('public')->deleteDirectory('testimonials');

        if (Schema::connection('admin')->hasTable('permissions')) {
            DB::connection('admin')->table('permissions')->where('name', 'testimonials')->delete();
        }

        Cache::forget('new-home.testimonials');

        if (class_exists(PermissionRegistrar::class)) {
            app(PermissionRegistrar::class)->forgetCachedPermissions();
        }
    }

    public function down(): void
    {
        // The rows are gone for good; nothing to bring back.
    }
};
