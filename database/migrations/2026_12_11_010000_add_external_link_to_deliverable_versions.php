<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Very large deliverables are shared as a link to Drive or WeTransfer, and
     * the platform keeps only the link (ARC-08).
     */
    public function up(): void
    {
        if (Schema::hasColumn('deliverable_versions', 'external_url')) {
            return;
        }

        Schema::table('deliverable_versions', function (Blueprint $table) {
            $table->string('external_url', 1000)->nullable();
            $table->string('file_path')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('deliverable_versions', function (Blueprint $table) {
            $table->dropColumn('external_url');
        });
    }
};
