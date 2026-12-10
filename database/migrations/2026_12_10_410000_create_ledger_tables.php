<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Double-entry books (FIN-01, FIN-03) on the main database (FIN-02). The
     * starting chart of accounts is a template for the accountant to review.
     * Entries are never edited: a mistake is undone by a reversing entry.
     */
    public function up(): void
    {
        if (Schema::hasTable('ledger_accounts')) {
            return;
        }

        Schema::create('ledger_accounts', function (Blueprint $table) {
            $table->id();
            $table->string('code', 12)->unique();
            $table->string('name');
            $table->string('type', 10); // asset | liability | equity | income | expense
            $table->string('system_key', 32)->nullable()->unique(); // used by automatic posting
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('journal_entries', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 24)->unique(); // JV-2026-00001
            $table->date('entry_on');
            $table->string('description', 255);
            $table->string('source_key', 80)->nullable()->unique(); // stops posting the same thing twice
            $table->foreignId('reverses_id')->nullable()->unique()->constrained('journal_entries');
            $table->string('created_by_name')->nullable();
            $table->timestamps();

            $table->index('entry_on');
        });

        Schema::create('journal_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('journal_entry_id')->constrained('journal_entries')->cascadeOnDelete();
            $table->foreignId('ledger_account_id')->constrained('ledger_accounts');
            $table->decimal('debit', 16, 2)->default(0);
            $table->decimal('credit', 16, 2)->default(0);
            $table->string('memo')->nullable();

            $table->index('ledger_account_id');
        });

        $accounts = [
            ['1000', 'Cash in hand', 'asset', 'cash'],
            ['1010', 'Bank', 'asset', 'bank'],
            ['1020', 'Petty cash', 'asset', 'petty_cash'],
            ['1100', 'Tax withheld by clients', 'asset', 'tax_withheld'],
            ['1200', 'Advances to staff', 'asset', 'staff_advances'],
            ['1500', 'Equipment', 'asset', null],
            ['2000', 'Owed to vendors', 'liability', 'payable'],
            ['2100', 'VAT payable', 'liability', 'vat'],
            ['3000', 'Owner capital', 'equity', null],
            ['3900', 'Opening balances', 'equity', null],
            ['4000', 'Service income', 'income', 'income'],
            ['4900', 'Other income', 'income', null],
            ['5000', 'Salaries', 'expense', 'salaries'],
            ['5100', 'Staff expense claims', 'expense', 'staff_expenses'],
            ['5200', 'Purchases and services', 'expense', 'purchases'],
            ['5300', 'Petty cash spending', 'expense', 'petty_spend'],
            ['5900', 'Other expenses', 'expense', null],
        ];
        $now = now();

        DB::table('ledger_accounts')->insert(array_map(
            fn (array $a): array => ['code' => $a[0], 'name' => $a[1], 'type' => $a[2], 'system_key' => $a[3], 'created_at' => $now, 'updated_at' => $now],
            $accounts,
        ));
    }

    public function down(): void
    {
        Schema::dropIfExists('journal_lines');
        Schema::dropIfExists('journal_entries');
        Schema::dropIfExists('ledger_accounts');
    }
};
