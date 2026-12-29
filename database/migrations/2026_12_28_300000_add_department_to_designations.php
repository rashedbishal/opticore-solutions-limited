<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A job title may belong to one department, so the employee form can offer only the titles of the chosen
     * department. A title with no department stays available to every department (all existing titles start so).
     */
    public function up(): void
    {
        // The admin test database keeps its tables between runs, so this may already be there.
        if (Schema::connection('admin')->hasColumn('designations', 'department_id')) {
            return;
        }

        Schema::connection('admin')->table('designations', function (Blueprint $table): void {
            $table->foreignId('department_id')->nullable()->after('name')->constrained('departments')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::connection('admin')->table('designations', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('department_id');
        });
    }
};
