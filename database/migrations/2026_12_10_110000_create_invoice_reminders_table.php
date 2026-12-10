<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Which payment reminders were handled for an invoice, so each is sent once
     * (Tier 1 BIL-06 A: 3 days before the due date, on it, then 3 and 7 days
     * after). A reminder that was no longer useful when the command ran is
     * recorded as skipped, not sent.
     */
    public function up(): void
    {
        Schema::create('invoice_reminders', function (Blueprint $table) {
            $table->id();
            $table->foreignUlid('invoice_id')->constrained('invoices')->cascadeOnDelete();
            $table->string('kind', 16); // before_3 | due | after_3 | after_7
            $table->boolean('sent');
            $table->timestamp('handled_at');

            $table->unique(['invoice_id', 'kind']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoice_reminders');
    }
};
