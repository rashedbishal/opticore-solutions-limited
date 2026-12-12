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
     * More rules that differ by employment type (ORG-20): the joining letter
     * template, and whether extra hours are recorded at all.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('employment_types', 'joining_template_id')) {
            return;
        }

        Schema::connection('admin')->table('employment_types', function (Blueprint $table) {
            $table->unsignedBigInteger('joining_template_id')->nullable();
            $table->boolean('records_extra_hours')->default(true);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('employment_types', function (Blueprint $table) {
            $table->dropColumn(['joining_template_id', 'records_extra_hours']);
        });
    }
};
