<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * HR can mark each application new, shortlisted or rejected and keep private notes; the age of an application
     * (created_at) is what the retention task looks at, so it gets an index.
     */
    public function up(): void
    {
        Schema::table('job_applications', function (Blueprint $table) {
            $table->string('status', 20)->default('new')->after('role');
            $table->text('notes')->nullable()->after('status');
            $table->index('status');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::table('job_applications', function (Blueprint $table) {
            $table->dropIndex(['status']);
            $table->dropIndex(['created_at']);
            $table->dropColumn(['status', 'notes']);
        });
    }
};
