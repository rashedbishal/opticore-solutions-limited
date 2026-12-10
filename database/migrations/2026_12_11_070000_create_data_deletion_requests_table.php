<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A client asking us to remove their personal data (AUD-12). Their details
     * are anonymised; invoices and other financial records stay.
     */
    public function up(): void
    {
        if (Schema::hasTable('data_deletion_requests')) {
            return;
        }

        Schema::create('data_deletion_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('reason', 1000)->nullable();
            $table->string('status', 10)->default('pending'); // pending | done | refused
            $table->string('decided_by_name')->nullable();
            $table->string('decision_note', 500)->nullable();
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('data_deletion_requests');
    }
};
