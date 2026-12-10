<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Why a client asked for changes. Only our own errors count against
     * performance (PERF-06).
     */
    public function up(): void
    {
        if (Schema::hasColumn('deliverable_versions', 'revision_cause')) {
            return;
        }

        Schema::table('deliverable_versions', function (Blueprint $table) {
            $table->string('revision_cause', 16)->nullable(); // our_error | client_change
        });
    }

    public function down(): void
    {
        Schema::table('deliverable_versions', function (Blueprint $table) {
            $table->dropColumn('revision_cause');
        });
    }
};
