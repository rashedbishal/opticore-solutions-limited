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
     * Which overview figures each person has chosen to hide (SA-20).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('admins', 'overview_hidden')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->json('overview_hidden')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn('overview_hidden');
        });
    }
};
