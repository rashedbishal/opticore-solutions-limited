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
     * An optional screen lock after idle time, opened with a PIN (SEC-04).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('admins', 'screen_pin')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->string('screen_pin')->nullable(); // hashed
            $table->unsignedSmallInteger('screen_lock_minutes')->default(0); // 0 = off
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn(['screen_pin', 'screen_lock_minutes']);
        });
    }
};
