<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Client name (shown only when an admin says so, POR-02) and keywords for
     * searching (POR-04).
     */
    public function up(): void
    {
        if (Schema::hasColumn('portfolios', 'client_name')) {
            return;
        }

        Schema::table('portfolios', function (Blueprint $table) {
            $table->string('client_name')->nullable();
            $table->boolean('show_client_name')->default(false);
            $table->string('keywords', 500)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('portfolios', function (Blueprint $table) {
            $table->dropColumn(['client_name', 'show_client_name', 'keywords']);
        });
    }
};
