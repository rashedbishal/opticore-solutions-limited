<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * How a project's income is shared between departments, entered by hand
     * (FIN-15).
     */
    public function up(): void
    {
        if (Schema::hasTable('revenue_splits')) {
            return;
        }

        Schema::create('revenue_splits', function (Blueprint $table) {
            $table->foreignUlid('project_id')->constrained('projects')->cascadeOnDelete();
            $table->unsignedBigInteger('department_id'); // admin database: no foreign key
            $table->unsignedTinyInteger('percent');
            $table->primary(['project_id', 'department_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('revenue_splits');
    }
};
