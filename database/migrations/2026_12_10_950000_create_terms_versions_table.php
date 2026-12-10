<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The agency's general terms, kept as numbered versions. A quotation keeps
     * the version that was current when it was sent (QUO-19).
     */
    public function up(): void
    {
        if (Schema::hasTable('terms_versions')) {
            return;
        }

        Schema::create('terms_versions', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('version')->unique();
            $table->text('body');
            $table->string('published_by_name');
            $table->timestamps();
        });

        Schema::table('quotation_versions', function (Blueprint $table) {
            $table->unsignedBigInteger('terms_version_id')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('quotation_versions', function (Blueprint $table) {
            $table->dropColumn('terms_version_id');
        });
        Schema::dropIfExists('terms_versions');
    }
};
