<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Financial closure of projects (BIL-18, BIL-19): a checklist and a final
     * authority per kind of project.
     */
    public function up(): void
    {
        if (Schema::hasTable('closure_rules')) {
            return;
        }

        Schema::table('projects', function (Blueprint $table) {
            $table->timestamp('closed_at')->nullable();
            $table->string('closed_by_name')->nullable();
        });

        Schema::create('closure_rules', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('category_id')->nullable()->unique(); // null = every other kind
            $table->json('items');
            $table->string('authority', 12)->default('accounts'); // pm | accounts | super_admin
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('closure_rules');
        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['closed_at', 'closed_by_name']);
        });
    }
};
