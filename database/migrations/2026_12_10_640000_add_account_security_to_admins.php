<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * Lock after five wrong passwords (SEC-11), password change every 90 days
     * (SEC-09) and self-service reset (SEC-08).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('admins', 'locked_at')) {
            return;
        }

        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->unsignedSmallInteger('failed_logins')->default(0);
            $table->timestamp('locked_at')->nullable();
            $table->timestamp('password_changed_at')->nullable();
        });

        // Nobody is told to change their password the day this goes live.
        DB::connection('admin')->table('admins')->update(['password_changed_at' => now()]);

        if (! Schema::connection('admin')->hasTable('password_reset_tokens')) {
            Schema::connection('admin')->create('password_reset_tokens', function (Blueprint $table) {
                $table->string('email')->primary();
                $table->string('token');
                $table->timestamp('created_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('password_reset_tokens');
        Schema::connection('admin')->table('admins', function (Blueprint $table) {
            $table->dropColumn(['failed_logins', 'locked_at', 'password_changed_at']);
        });
    }
};
