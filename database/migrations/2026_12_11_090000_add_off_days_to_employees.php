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
     * Weekly off days for one person, when they differ from the company's (ATT-05).
     * Null means the company's days apply.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('employees', 'weekly_off_days')) {
            return;
        }

        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->json('weekly_off_days')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->dropColumn('weekly_off_days');
        });
    }
};
