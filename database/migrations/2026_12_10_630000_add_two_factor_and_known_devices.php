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
     * Two-factor sign-in for staff (SEC-01, SEC-02) and the devices each has
     * signed in from, for new-device alerts (SEC-05).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('admin_known_devices')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->text('two_factor_secret')->nullable(); // encrypted
            $table->text('two_factor_recovery')->nullable(); // encrypted list of hashes
            $table->timestamp('two_factor_confirmed_at')->nullable();
            $table->unsignedBigInteger('two_factor_last_step')->nullable();
        });

        Schema::connection('admin')->create('admin_known_devices', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('admin_id')->index();
            $table->string('device_hash', 64);
            $table->timestamps();

            $table->unique(['admin_id', 'device_hash']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('admin_known_devices');
        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn(['two_factor_secret', 'two_factor_recovery', 'two_factor_confirmed_at', 'two_factor_last_step']);
        });
    }
};
