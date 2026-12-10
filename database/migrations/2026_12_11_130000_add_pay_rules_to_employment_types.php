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
     * The festival bonus rule can differ by employment type (ORG-20, PAY-02):
     * a share of salary, after some months of service. 0% means no bonus.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('employment_types', 'festival_bonus_percent')) {
            return;
        }

        Schema::connection('admin')->table('employment_types', function (Blueprint $table) {
            $table->unsignedTinyInteger('festival_bonus_percent')->default(50);
            $table->unsignedSmallInteger('festival_bonus_after_months')->default(12);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('employment_types', function (Blueprint $table) {
            $table->dropColumn(['festival_bonus_percent', 'festival_bonus_after_months']);
        });
    }
};
