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
     * Why an account is suspended (SA-16). Leaving the company uses the same
     * switch, with no reason here.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('admins', 'suspension_reason')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->string('suspension_reason', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn('suspension_reason');
        });
    }
};
