<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var string|null
     */
    protected $connection = 'admin';

    /**
     * The final settlement, worked out by HR and entered here (PAY-13).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('offboardings', 'settlement_amount')) {
            return;
        }

        Schema::connection('admin')->table('offboardings', function (Blueprint $table) {
            $table->decimal('settlement_amount', 12, 2)->nullable();
            $table->text('settlement_note')->nullable();
            $table->timestamp('settlement_paid_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('offboardings', function (Blueprint $table) {
            $table->dropColumn(['settlement_amount', 'settlement_note', 'settlement_paid_at']);
        });
    }
};
