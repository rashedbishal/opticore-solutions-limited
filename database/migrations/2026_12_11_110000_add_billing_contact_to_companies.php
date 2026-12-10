<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * An optional second person who also gets the invoice and payment emails
     * (CLI-03). The account holder is still the primary contact.
     */
    public function up(): void
    {
        if (Schema::hasColumn('companies', 'billing_email')) {
            return;
        }

        Schema::table('companies', function (Blueprint $table) {
            $table->string('billing_name')->nullable();
            $table->string('billing_email')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->dropColumn(['billing_name', 'billing_email']);
        });
    }
};
