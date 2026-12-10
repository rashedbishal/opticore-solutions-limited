<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Which staff member looks after a client (CLI-24). Staff live in the admin
     * database, so there is no foreign key.
     */
    public function up(): void
    {
        if (Schema::hasColumn('companies', 'counselor_admin_id')) {
            return;
        }

        Schema::table('companies', function (Blueprint $table) {
            $table->unsignedBigInteger('counselor_admin_id')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn('counselor_admin_id');
        });
    }
};
