<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * FIN-03 and FIN-04: the accountant's review of the books is recorded here, one row for every decision, so
 * the history is never overwritten. The fingerprint says what the accountant saw: if the chart of accounts
 * changes afterwards the approval no longer counts.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accountant_reviews', function (Blueprint $table) {
            $table->id();
            $table->string('item', 40)->index();
            $table->string('status', 20); // approved | changes_requested
            $table->string('reviewer_name');
            $table->string('reviewer_email')->nullable();
            $table->text('notes')->nullable();
            $table->string('fingerprint', 64)->nullable();
            $table->unsignedBigInteger('recorded_by_admin_id')->nullable();
            $table->date('reviewed_on');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('accountant_reviews');
    }
};
