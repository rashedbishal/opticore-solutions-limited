<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Which service of a sub category was bought (CMS: Services), so staff can see it. The name is kept as well, so the
     * record still reads right if the service is later renamed or removed.
     */
    public function up(): void
    {
        if (Schema::hasColumn('transactions', 'service_id')) {
            return;
        }

        Schema::table('transactions', function (Blueprint $table) {
            $table->foreignUlid('service_id')->nullable()->constrained('services')->nullOnDelete();
            $table->string('service_name')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('service_id');
            $table->dropColumn('service_name');
        });
    }
};
