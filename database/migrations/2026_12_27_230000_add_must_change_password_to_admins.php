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
     * HR chooses the first password of an account it creates, so the owner must replace it at the first sign-in.
     */
    public function up(): void
    {
        if (! Schema::connection('admin')->hasColumn('admins', 'must_change_password')) {
            Schema::connection('admin')->table('admins', fn (Blueprint $table) => $table->boolean('must_change_password')->default(false));
        }
    }

    public function down(): void
    {
        if (Schema::connection('admin')->hasColumn('admins', 'must_change_password')) {
            Schema::connection('admin')->table('admins', fn (Blueprint $table) => $table->dropColumn('must_change_password'));
        }
    }
};
