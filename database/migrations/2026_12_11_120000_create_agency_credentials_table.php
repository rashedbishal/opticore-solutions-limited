<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Extra items on the "Who Are We?" page, managed in the CMS: awards,
     * certificates, partners and the like (POR-05).
     */
    public function up(): void
    {
        if (Schema::hasTable('agency_credentials')) {
            return;
        }

        Schema::create('agency_credentials', function (Blueprint $table) {
            $table->id();
            $table->string('title', 150);
            $table->string('body', 1000)->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('agency_credentials');
    }
};
