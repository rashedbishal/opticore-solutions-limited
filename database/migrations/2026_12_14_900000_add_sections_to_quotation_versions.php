<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * What a quotation promises, in plain sections, and how many revisions are
     * included. Changing any of them is a new version the client approves again.
     */
    public function up(): void
    {
        if (! Schema::hasColumn('quotation_versions', 'scope')) {
            Schema::table('quotation_versions', function (Blueprint $table) {
                $table->text('scope')->nullable();
                $table->text('assumptions')->nullable();
                $table->text('exclusions')->nullable();
                $table->text('deliverables_text')->nullable();
                $table->unsignedSmallInteger('revisions_included')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('quotation_versions', 'scope')) {
            Schema::table('quotation_versions', fn (Blueprint $table) => $table->dropColumn(['scope', 'assumptions', 'exclusions', 'deliverables_text', 'revisions_included']));
        }
    }
};
