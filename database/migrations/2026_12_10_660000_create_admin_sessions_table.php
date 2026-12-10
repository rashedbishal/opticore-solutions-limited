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
     * Where each staff account is signed in, so a session can be ended
     * (SEC-06).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('admin_sessions')) {
            return;
        }

        Schema::connection('admin')->create('admin_sessions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('admin_id')->index();
            $table->string('token_hash', 64)->unique();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->timestamp('last_seen_at');
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('admin_sessions');
    }
};
