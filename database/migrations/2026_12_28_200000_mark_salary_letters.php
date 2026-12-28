<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::connection('admin')->hasColumn('employee_documents', 'shows_salary')) {
            return;
        }

        Schema::connection('admin')->table('employee_documents', function (Blueprint $table) {
            $table->boolean('shows_salary')->default(false);
        });

        // Letters made before this column existed, from a template that prints the salary.
        DB::connection('admin')->table('employee_documents')
            ->whereIn('document_template_id', DB::connection('admin')->table('document_templates')->where('body', '~', '\{\{\s*salary\s*\}\}')->select('id'))
            ->update(['shows_salary' => true]);
    }

    public function down(): void
    {
        Schema::connection('admin')->table('employee_documents', function (Blueprint $table) {
            $table->dropColumn('shows_salary');
        });
    }
};
