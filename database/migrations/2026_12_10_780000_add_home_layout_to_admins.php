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
     * How each person has arranged their staff home page (SA-20).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('admins', 'home_layout')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->json('home_layout')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn('home_layout');
        });
    }
};
