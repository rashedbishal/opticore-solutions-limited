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
     * A letter made again from the same template for the same person becomes
     * the next version; the earlier ones stay readable.
     */
    public function up(): void
    {
        if (! Schema::connection('admin')->hasColumn('employee_documents', 'version')) {
            Schema::connection('admin')->table('employee_documents', function (Blueprint $table) {
                $table->unsignedSmallInteger('version')->default(1);
                $table->unsignedBigInteger('document_template_id')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::connection('admin')->hasColumn('employee_documents', 'version')) {
            Schema::connection('admin')->table('employee_documents', fn (Blueprint $table) => $table->dropColumn(['version', 'document_template_id']));
        }
    }
};
