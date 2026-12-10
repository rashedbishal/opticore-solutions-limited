<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A delivery estimate on a quotation is proposed by the counselor and
     * confirmed by a Team Leader or project manager before it is sent (QUO-20).
     */
    public function up(): void
    {
        if (Schema::hasColumn('quotation_versions', 'delivery_confirmed_at')) {
            return;
        }

        Schema::table('quotation_versions', function (Blueprint $table) {
            $table->timestamp('delivery_confirmed_at')->nullable();
            $table->string('delivery_confirmed_by_name')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('quotation_versions', function (Blueprint $table) {
            $table->dropColumn(['delivery_confirmed_at', 'delivery_confirmed_by_name']);
        });
    }
};
