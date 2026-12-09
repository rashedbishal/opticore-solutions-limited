<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The client company: the tenant boundary for every client-owned table
     * (decision D3). One client login belongs to exactly one company (Tier 1
     * CLI-16). Existing users keep a null company until the fake data is wiped.
     */
    public function up(): void
    {
        Schema::create('companies', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('name');
            $table->string('type', 16)->default('company'); // company | individual
            $table->string('status', 16)->default('active'); // active | suspended
            $table->string('industry')->nullable();
            $table->string('phone', 32)->nullable();
            $table->text('address')->nullable();
            $table->unsignedSmallInteger('established_year')->nullable();
            $table->text('description')->nullable();
            $table->string('trade_licence_path')->nullable();
            $table->timestampTz('suspended_at')->nullable();
            $table->text('suspension_reason')->nullable();
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignUlid('company_id')->nullable()->after('id')->constrained('companies')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('company_id');
        });

        Schema::dropIfExists('companies');
    }
};
