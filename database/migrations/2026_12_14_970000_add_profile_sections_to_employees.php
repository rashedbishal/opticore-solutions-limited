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
     * Three standard profile sections: qualifications and experience, software
     * proficiency, and portfolio links.
     */
    public function up(): void
    {
        if (! Schema::connection('admin')->hasColumn('employees', 'qualifications')) {
            Schema::connection('admin')->table('employees', function (Blueprint $table) {
                $table->text('qualifications')->nullable();
                $table->text('software_skills')->nullable();
                $table->text('portfolio_links')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::connection('admin')->hasColumn('employees', 'qualifications')) {
            Schema::connection('admin')->table('employees', fn (Blueprint $table) => $table->dropColumn(['qualifications', 'software_skills', 'portfolio_links']));
        }
    }
};
