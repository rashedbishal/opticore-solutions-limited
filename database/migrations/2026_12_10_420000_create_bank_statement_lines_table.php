<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Imported bank statement rows (FIN-14), matched against Bank entries in
     * the books. A positive amount is money in.
     */
    public function up(): void
    {
        if (Schema::hasTable('bank_statement_lines')) {
            return;
        }

        Schema::create('bank_statement_lines', function (Blueprint $table) {
            $table->id();
            $table->date('posted_on');
            $table->string('description', 255);
            $table->decimal('amount', 16, 2);
            $table->string('fingerprint', 64)->unique(); // importing the same file again adds nothing
            $table->foreignId('journal_line_id')->nullable()->unique()->constrained('journal_lines')->nullOnDelete();
            $table->timestamps();

            $table->index('posted_on');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bank_statement_lines');
    }
};
