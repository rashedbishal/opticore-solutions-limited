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
     * Why a login was suspended (SA-16). A reason marks a suspension that can
     * be lifted, unlike the login block of someone who left.
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('admins', 'suspended_reason')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->string('suspended_reason')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn('suspended_reason');
        });
    }
};
