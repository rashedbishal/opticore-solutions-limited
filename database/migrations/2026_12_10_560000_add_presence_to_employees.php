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
     * Presence: automatic, with a manual override (INT-05, INT-06).
     */
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('employees', 'last_seen_at')) {
            return;
        }

        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->timestamp('last_seen_at')->nullable();
            $table->string('presence_override', 8)->nullable(); // busy | away
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('employees', function (Blueprint $table) {
            $table->dropColumn(['last_seen_at', 'presence_override']);
        });
    }
};
