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
     * Asking to change something another Super Admin last changed (SA-05).
     * It stays pending until someone acts (SA-07).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasTable('edit_permissions')) {
            return;
        }

        Schema::connection('admin')->create('edit_permissions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('requester_admin_id')->index();
            $table->unsignedBigInteger('previous_admin_id');
            $table->string('route', 80);
            $table->string('record', 80);
            $table->string('summary', 255);
            $table->string('url', 500)->nullable();
            $table->string('status', 8)->default('pending'); // pending | approved | refused | used
            $table->string('decided_by_name')->nullable();
            $table->timestamps();

            $table->index(['route', 'record', 'status']);
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->dropIfExists('edit_permissions');
    }
};
