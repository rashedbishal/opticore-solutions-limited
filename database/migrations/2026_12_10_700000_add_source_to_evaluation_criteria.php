<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * Whether a criterion is scored by a person or worked out from records
     * (PERF-05: an admin decides).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('evaluation_criteria', 'source')) {
            return;
        }

        Schema::connection('admin')->table('evaluation_criteria', function (Blueprint $table) {
            $table->string('source', 16)->default('manual'); // manual | on_time_tasks | punctuality
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('evaluation_criteria', function (Blueprint $table) {
            $table->dropColumn('source');
        });
    }
};
